import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import Document from 'App/Models/Document'
import BadRequestException from 'App/Exceptions/BadRequestException'
import Indeximage from 'App/Models/Indeximage'
import Database from '@ioc:Adonis/Lucid/Database'
import BadRequest from 'App/Exceptions/BadRequestException'
import AuditLogger from 'App/Services/Audit/AuditLogger'
import Company from 'App/Models/Company'
import OrderCertificate from 'App/Models/OrderCertificate'
const fileRename = require('../../Services/fileRename/fileRename')


export default class DocumentsController {
    private async validateOrderCertificateLink(orderCertificateId: number | null | undefined, companiesId: number, documentId?: number) {
        if (!orderCertificateId) return

        const company = await Company.findOrFail(companiesId)
        const orderCertificate = await OrderCertificate.query()
            .where('id', orderCertificateId)
            .andWhere('companies_id', companiesId)
            .first()

        if (!orderCertificate) throw new BadRequestException('Formulário não encontrado para a empresa logada', 422)
        if (!company.module_order_certificates) throw new BadRequestException('A empresa não possui o módulo de formulários habilitado', 422)

        const alreadyLinked = await Document.query()
            .where('order_certificate_id', orderCertificateId)
            .if(documentId, (query) => query.andWhereNot('id', documentId!))
            .first()

        if (alreadyLinked) throw new BadRequestException('Este formulário já está vinculado a outro documento', 422)
    }


    public async index({ auth, params, response }: HttpContextContract) {
        const authenticate = await auth.use('api').authenticate()
        try {
            const data = await Document.query()
                .where('companies_id', authenticate.companies_id)
                .andWhere('typebooks_id', params.typebooks_id)
            return response.status(200).send(data)
        } catch (error) {
            return error
        }
    }

    public async store(ctx: HttpContextContract) {
      const { auth, request, response } = ctx

      const authenticate = await auth.use('api').authenticate()
        const documentPayload = request.only(Document.fillable)
        documentPayload.companies_id = authenticate.companies_id
        await this.validateOrderCertificateLink(documentPayload.order_certificate_id, authenticate.companies_id)
        try {
            const data = await Document.create(documentPayload)
            await AuditLogger.created(ctx, {
                companiesId: authenticate.companies_id,
                userId: authenticate.id,
                action: 'document_create',
                entityTable: 'documents',
                entityId: data.id,
                resourceKey: `documents:${data.typebooks_id}:${data.id}`,
                entityKey: {
                    typebooks_id: data.typebooks_id,
                    document_id: data.id,
                    bookrecords_id: data.bookrecords_id,
                },
                description: `Usuário ${authenticate.name || authenticate.username} criou o documento ${data.id}`,
                afterData: data,
            })
            return response.status(201).send(data)
        } catch (error) {
            //return error
            throw new BadRequestException('Bad Request', 401, error)
        }
    }

    public async update(ctx: HttpContextContract) {
        const { auth, request, params, response } = ctx
      
        const authenticate = await auth.use('api').authenticate()
        const companies_id = authenticate.companies_id
        const body = request.only(Document.fillable)
        body.id = params.id
        body.companies_id = companies_id

        const data = await Document.query()
            .where('id', params.id)
            .andWhere('companies_id', companies_id)
            .andWhere('typebooks_id', params.typebooks_id)
            .first()
        if (!data) return response.notFound({ message: 'Documento não encontrado' })
        body.typebooks_id = data.typebooks_id

        try {
            await this.validateOrderCertificateLink(body.order_certificate_id, companies_id, data.id)
            const beforeDocument = data.serialize()
            await data.fill(body).save()
            await AuditLogger.updated(ctx, {
                companiesId: companies_id,
                userId: authenticate.id,
                action: 'document_update',
                entityTable: 'documents',
                entityId: data.id,
                resourceKey: `documents:${data.typebooks_id}:${data.id}`,
                entityKey: {
                    typebooks_id: data.typebooks_id,
                    document_id: data.id,
                    bookrecords_id: data.bookrecords_id,
                },
                description: `Usuário ${authenticate.name || authenticate.username} alterou o documento ${data.id}`,
                beforeData: beforeDocument,
                afterData: data,
            })
            return response.status(201).send({ data, params: params.id })
        } catch (error) {
            throw new BadRequestException('Bad Request', 401, error)
        }
    }


    public async destroy(ctx: HttpContextContract) {
        const { auth, params, response } = ctx

        const authenticate = await auth.use('api').authenticate()
        const companies_id = authenticate.companies_id
        try {
            const beforeDocument = await Document.query()
                .where('id', "=", params.id)
                .andWhere('typebooks_id', '=', params.typebooks_id)
                .andWhere('companies_id', "=", companies_id)
                .first()

            //excluir imagens do google drive
            const listOfImagesToDeleteGDrive = await Indeximage.query()
                .preload('typebooks')
                .where('typebooks_id', '=', params.typebooks_id)
                .andWhere('documents_id', "=", params.id)
                .andWhere('companies_id', "=", companies_id)


            if (listOfImagesToDeleteGDrive.length > 0) {
                var file_name = listOfImagesToDeleteGDrive.map(function (item) {
                    return { file_name: item.file_name, path: item.typebooks.path }   //retorna o item original elevado ao quadrado
                });
                fileRename.deleteFile(file_name)
            }

            await Indeximage.query()
                .where('typebooks_id', '=', params.typebooks_id)
                .andWhere('bookrecords_id', "=", params.id)
                .andWhere('companies_id', "=", companies_id).delete()

            const data = await Document.query()
                .where('id', "=", params.id)
                .andWhere('typebooks_id', '=', params.typebooks_id)
                .andWhere('companies_id', "=", companies_id).delete()

            await AuditLogger.deleted(ctx, {
                companiesId: companies_id,
                userId: authenticate.id,
                action: 'document_delete',
                entityTable: 'documents',
                entityId: Number(params.id),
                resourceKey: `documents:${params.typebooks_id}:${params.id}`,
                entityKey: {
                    typebooks_id: Number(params.typebooks_id),
                    document_id: Number(params.id),
                },
                description: `Usuário ${authenticate.name || authenticate.username} excluiu o documento ${params.id}`,
                beforeData: beforeDocument,
                metadata: {
                    deleted_indeximages: listOfImagesToDeleteGDrive.length,
                },
            })

            return response.status(201).send({ data, message: "Excluido com sucesso!!" })
        } catch (error) {
            return error

        }

    }


    //EXCLUSÃO EM LOTES
    public async destroyManyBookRecords({ auth, request, response }: HttpContextContract) {
        const { companies_id } = await auth.use('api').authenticate()
        const { typebooks_id, Box, startCod, endCod, deleteImages } = request.only(['typebooks_id', 'Box', 'startCod', 'endCod', 'deleteImages'])

        //deleteImages
        //se 1  = exclui somente o livro
        //se 2 = exclui somente as imagens
        //se 3 = exclui imagens e livro

        async function deleteIndexImages() {
            try {
                const deleteData = await Indeximage
                    .query()
                    .delete()
                    .whereIn("documents_id",
                        Database.from('documents')
                            .select('id')
                            .where('typebooks_id', '=', typebooks_id)
                            .andWhere('companies_id', '=', companies_id)
                            .whereRaw(query))
                return response.status(201).send({ deleteData })
            } catch (error) {
                return error
            }

        }

        async function deleteBookrecord() {
            try {
                const data = await Document
                    .query()
                    .where('typebooks_id', '=', typebooks_id)
                    .andWhere('companies_id', '=', companies_id)
                    .whereRaw(query)
                    .delete()
                return response.status(201).send({ data })
            } catch (error) {
                return error
            }
        }

        async function deleteImagesGoogle() {
            try {
                const listOfImagesToDeleteGDrive = await Indeximage
                    .query()
                    .preload('typebooks')
                    .whereIn("documents_id",
                        Database.from('documents')
                            .select('id')
                            .where('typebooks_id', '=', typebooks_id)
                            .andWhere('companies_id', '=', companies_id)
                            .whereRaw(query))
                if (listOfImagesToDeleteGDrive.length > 0) {
                    var file_name = listOfImagesToDeleteGDrive.map(function (item) {
                        return { file_name: item.file_name, path: item.typebooks.path }   //retorna o item original elevado ao quadrado
                    });
                    fileRename.deleteFile(file_name)
                }
            } catch (error) {
                return error
            }

        }

        let query = '1 = 1'
        if (Box == undefined)
            return null
        if (typebooks_id != undefined) {
            if (Box != undefined) {
                query += ` and book=${Box} `
            }
            if (startCod != undefined && endCod != undefined && startCod > 0 && endCod > 0)
                query += ` and cod>=${startCod} and cod <=${endCod} `

            try {
                //se 1  = exclui somente o livro
                if (deleteImages == 1) {
                    await deleteIndexImages()
                    await deleteBookrecord()
                }
                //se 2 = exclui somente as imagens
                else if (deleteImages == 2) {
                    await deleteImagesGoogle()
                    await deleteIndexImages()
                }
                //se 3 = exclui imagens e livro
                else if (deleteImages == 3) {
                    await deleteImagesGoogle()
                    await deleteIndexImages()
                    await deleteBookrecord()
                }
            } catch (error) {
                throw new BadRequest('Bad Request update', 401, 'bookrecord_error_102')
            }

        }
    }

    //***************************************************** */
}
