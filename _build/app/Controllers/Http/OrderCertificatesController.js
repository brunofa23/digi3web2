"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const Validator_1 = global[Symbol.for('ioc.use')]("Adonis/Core/Validator");
const Database_1 = __importDefault(global[Symbol.for('ioc.use')]("Adonis/Lucid/Database"));
const luxon_1 = require("luxon");
const OrderCertificate_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/OrderCertificate"));
const Person_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Person"));
const MarriedCertificate_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/MarriedCertificate"));
const BornCertificate_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/BornCertificate"));
const DeathCertificate_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/DeathCertificate"));
const SecondcopyCertificate_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/SecondcopyCertificate"));
const MandateCertificate_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/MandateCertificate"));
const CommunicationCertificate_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/CommunicationCertificate"));
const OrderCertificateAverbation_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/OrderCertificateAverbation"));
const AverbationDescription_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/AverbationDescription"));
const DocumentTypeBook_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/DocumentTypeBook"));
const Document_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Document"));
const uploadImages_1 = global[Symbol.for('ioc.use')]("App/Services/uploads/uploadImages");
const Receipt_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Receipt"));
const EmployeeVerification_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/EmployeeVerification"));
const EmployeeVerificationXCertificate_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/EmployeeVerificationXCertificate"));
const BadRequestException_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Exceptions/BadRequestException"));
const User_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/User"));
const Groupxpermission_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Groupxpermission"));
const Hash_1 = __importDefault(global[Symbol.for('ioc.use')]("Adonis/Core/Hash"));
class OrderCertificatesController {
    async averbationLabelsReport({ auth, request, response }) {
        const user = await auth.use('api').authenticate();
        const filters = await request.validate({ schema: Validator_1.schema.create({
                employeeVerificationId: Validator_1.schema.number(),
                dateStart: Validator_1.schema.date({ format: 'yyyy-MM-dd' }),
                dateEnd: Validator_1.schema.date({ format: 'yyyy-MM-dd' }),
                receiptIds: Validator_1.schema.string.optional(),
            }) });
        if (filters.dateEnd < filters.dateStart) {
            throw new BadRequestException_1.default('A data final deve ser igual ou posterior à data inicial.', 422, 'invalid_report_period');
        }
        const receiptFilters = filters.receiptIds?.split(',').map((value) => value.trim()).filter(Boolean) ?? [];
        const receiptRanges = receiptFilters.map((value) => {
            const match = value.match(/^(\d+)(?:-(\d+))?$/);
            if (!match)
                throw new BadRequestException_1.default('Informe números de recibo separados por vírgula ou intervalos válidos.', 422, 'invalid_receipt_filter');
            const start = Number(match[1]);
            const end = Number(match[2] ?? match[1]);
            if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 1 || end < start) {
                throw new BadRequestException_1.default('Informe números de recibo válidos e intervalos em ordem crescente.', 422, 'invalid_receipt_filter');
            }
            return { start, end };
        });
        const labelsQuery = Database_1.default
            .from('employee_verification_x_receipts as evxr')
            .join('employee_verifications as ev', 'ev.id', 'evxr.employee_verification_id')
            .join('receipts as r', 'r.id', 'evxr.receipt_id')
            .join('order_certificates as oc', 'oc.id', 'r.order_certificate_id')
            .join('order_certificate_averbations as oca', 'oca.order_certificate_id', 'oc.id')
            .leftJoin('averbation_descriptions as ad', 'ad.id', 'oca.averbation_description_id')
            .where('evxr.companies_id', user.companies_id)
            .where('ev.companies_id', user.companies_id)
            .where('r.companies_id', user.companies_id)
            .where('oc.companies_id', user.companies_id)
            .where('oca.companies_id', user.companies_id)
            .where('evxr.employee_verification_id', filters.employeeVerificationId)
            .where('ev.local', 'receipt')
            .where('oc.book_id', 21)
            .whereBetween('evxr.date', [
            `${filters.dateStart.toISODate()} 00:00:00`,
            `${filters.dateEnd.toISODate()} 23:59:59`,
        ])
            .distinct('oca.id')
            .select(Database_1.default.raw("COALESCE(oca.label_text, CASE WHEN ad.description IS NULL OR ad.description = '' THEN CONCAT('Livro:', COALESCE(oca.book_number, ''), ' Folha:', COALESCE(oca.sheet_number, ''), ' T:', COALESCE(oca.term_number, '')) ELSE CONCAT('Livro:', COALESCE(oca.book_number, ''), ' Folha:', COALESCE(oca.sheet_number, ''), ' T:', COALESCE(oca.term_number, ''), '\\n', ad.description) END) as labelText"))
            .orderBy('oca.id', 'asc');
        if (receiptRanges.length) {
            labelsQuery.where((query) => {
                receiptRanges.forEach(({ start, end }, index) => {
                    if (start === end) {
                        if (index === 0)
                            query.where('r.id', start);
                        else
                            query.orWhere('r.id', start);
                    }
                    else if (index === 0)
                        query.whereBetween('r.id', [start, end]);
                    else
                        query.orWhereBetween('r.id', [start, end]);
                });
            });
        }
        return response.ok(await labelsQuery);
    }
    async saveAverbations(raw, orderCertificateId, companiesId, bookId, trx) {
        let rows;
        try {
            rows = typeof raw === 'string' ? JSON.parse(raw) : raw;
        }
        catch {
            throw new Error('Averbações: lista inválida');
        }
        if (!Array.isArray(rows))
            throw new Error('Averbações: lista inválida');
        const isOptionalInteger = (value) => value === null || value === undefined || value === '' ||
            (/^(0|[1-9]\d*)$/.test(String(value)) && Number(value) <= 4294967295);
        if (rows.some((row) => !row || !isOptionalInteger(row.bookNumber) || !isOptionalInteger(row.sheetNumber) ||
            !isOptionalInteger(row.termNumber) || !isOptionalInteger(row.averbationDescriptionId) ||
            !isOptionalInteger(row.documentTypeBookId))) {
            throw new Error('Averbações: os campos devem conter valores inteiros válidos');
        }
        const descriptionIds = [...new Set(rows.map((row) => row.averbationDescriptionId).filter((value) => value != null && value !== '').map(Number))];
        const bookTypeIds = [...new Set(rows.map((row) => row.documentTypeBookId).filter((value) => value != null && value !== '').map(Number))];
        if (descriptionIds.length || bookTypeIds.length) {
            const descriptions = await AverbationDescription_1.default.query({ client: trx })
                .where('companiesId', companiesId).where('bookId', bookId).whereIn('id', descriptionIds);
            const bookTypes = bookTypeIds.length
                ? await DocumentTypeBook_1.default.query({ client: trx }).where('companies_id', companiesId).whereIn('id', bookTypeIds)
                : [];
            if ((descriptionIds.length && descriptions.length !== descriptionIds.length) ||
                (bookTypeIds.length && bookTypes.length !== bookTypeIds.length)) {
                throw new Error('Averbações: descrição, tipo de Pré atendimento ou tipo de livro indisponível para esta empresa');
            }
        }
        await OrderCertificateAverbation_1.default.query({ client: trx }).where('orderCertificateId', orderCertificateId).where('companiesId', companiesId).delete();
        for (const row of rows) {
            await OrderCertificateAverbation_1.default.create({
                companiesId,
                orderCertificateId,
                bookNumber: row.bookNumber == null || row.bookNumber === '' ? null : Number(row.bookNumber),
                sheetNumber: row.sheetNumber == null || row.sheetNumber === '' ? null : Number(row.sheetNumber),
                termNumber: row.termNumber == null || row.termNumber === '' ? null : Number(row.termNumber),
                averbationDescriptionId: row.averbationDescriptionId == null || row.averbationDescriptionId === '' ? null : Number(row.averbationDescriptionId),
                documentTypeBookId: row.documentTypeBookId == null || row.documentTypeBookId === '' ? null : Number(row.documentTypeBookId),
                labelText: row.labelText == null ? null : String(row.labelText).replace(/[^\S\r\n]+$/u, ''),
            }, { client: trx });
        }
    }
    isValidMandateCpf(cpf) {
        if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf))
            return false;
        for (let length = 9; length <= 10; length++) {
            let sum = 0;
            for (let index = 0; index < length; index++)
                sum += Number(cpf[index]) * (length + 1 - index);
            const check = (sum * 10) % 11;
            if ((check === 10 ? 0 : check) !== Number(cpf[length]))
                return false;
        }
        return true;
    }
    async saveMandate(data, companiesId, usrId, trx) {
        const required = ['requestDate', 'mandateType', 'applicantName'];
        if (required.some((field) => !String(data[field] ?? '').trim()))
            throw new Error('Mandado: preencha os campos obrigatórios');
        const mandateType = Number(data.mandateType);
        const rectificationType = this.toNumber(data.rectificationType);
        const cpf = this.normalizeCpfValue(data.applicantCpf);
        const cpfRaw = String(data.applicantCpf ?? '').trim();
        const whatsappRaw = String(data.applicantWhatsapp ?? '').trim();
        const whatsappWithCountryCode = whatsappRaw.replace(/\D/g, '');
        const whatsapp = whatsappWithCountryCode.length === 13 && whatsappWithCountryCode.startsWith('55')
            ? whatsappWithCountryCode.slice(2)
            : whatsappWithCountryCode;
        if (cpfRaw && (!cpf || !/^[\d.\-\s]+$/.test(cpfRaw) || !this.isValidMandateCpf(cpf))) {
            throw new Error('Mandado: informe um CPF válido');
        }
        if (whatsappRaw && (!/^[+\d().\s-]+$/.test(whatsappRaw) || !/^[1-9]\d9\d{8}$/.test(whatsapp))) {
            throw new Error('Mandado: informe um WhatsApp válido com DDD');
        }
        const requestDate = luxon_1.DateTime.fromISO(String(data.requestDate), { zone: 'America/Sao_Paulo' });
        const scheduleDate = data.scheduleDate ? luxon_1.DateTime.fromISO(String(data.scheduleDate), { zone: 'America/Sao_Paulo' }) : null;
        if (!Number.isInteger(mandateType) || mandateType < 1 || mandateType > 15 ||
            !requestDate.isValid || !/^\d{4}-\d{2}-\d{2}$/.test(String(data.requestDate)) ||
            (scheduleDate && (!scheduleDate.isValid || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(String(data.scheduleDate)))) ||
            (mandateType === 2 && ![1, 2, 3].includes(rectificationType ?? 0)) ||
            String(data.applicantName).trim().length > 100 || whatsappRaw.length > 20 ||
            String(data.applicantPhone ?? '').length > 20 || String(data.applicantEmail ?? '').length > 100 ||
            String(data.registeredData ?? '').length > 255 || String(data.registeredName2 ?? '').length > 255 ||
            String(data.registeredCity ?? '').length > 100 ||
            String(data.obs ?? '').length > 500 ||
            ['bookNumber', 'sheetNumber', 'termNumber'].some((field) => data[field] !== null && data[field] !== undefined && data[field] !== '' && (!Number.isInteger(Number(data[field])) || Number(data[field]) < 0))) {
            throw new Error('Mandado: dados inválidos ou acima do limite permitido');
        }
        const existingId = this.toNumber(data.id);
        const certificate = existingId
            ? await MandateCertificate_1.default.query({ client: trx }).where('id', existingId).where('companiesId', companiesId).firstOrFail()
            : new MandateCertificate_1.default();
        certificate.useTransaction(trx);
        certificate.merge({
            companiesId, usrId, requestDate, scheduleDate,
            mandateType,
            rectificationType: mandateType === 2 ? rectificationType : null,
            transcriptionType: null,
            hasPowerOfAttorney: null,
            applicantName: String(data.applicantName).trim(), applicantCpf: cpf,
            applicantWhatsapp: whatsapp || null,
            applicantPhone: data.applicantPhone || null, applicantEmail: data.applicantEmail || null,
            registeredData: data.registeredData || null, registeredCity: data.registeredCity || null,
            registeredName2: data.registeredName2 === undefined ? certificate.registeredName2 : data.registeredName2 || null,
            bookNumber: this.toNumber(data.bookNumber), sheetNumber: this.toNumber(data.sheetNumber),
            termNumber: this.toNumber(data.termNumber), obs: data.obs || null,
            statusForm: data.statusForm || 'draft', inactive: this.toBoolean(data.inactive),
        });
        await certificate.save();
        return certificate.id;
    }
    async saveCommunication(data, companiesId, usrId, trx) {
        const registeredName = String(data.registeredName ?? '').trim();
        const originOffice = String(data.originOffice ?? '').trim();
        const destinationOffice = String(data.destinationOffice ?? '').trim();
        const originObs = String(data.originObs ?? '').trim();
        const destinationObs = String(data.destinationObs ?? '').trim();
        if (!registeredName || !destinationOffice ||
            registeredName.length > 255 || originOffice.length > 255 || destinationOffice.length > 255 ||
            originObs.length > 500 || destinationObs.length > 500 ||
            ![1, 2].includes(Number(data.serviceType)) ||
            ![1, 2, 3].includes(Number(data.deliveryType)) ||
            ![1, 2, 3].includes(Number(data.communicationType))) {
            throw new Error('Comunicação: preencha os campos obrigatórios com valores válidos');
        }
        const existingId = this.toNumber(data.id);
        const certificate = existingId
            ? await CommunicationCertificate_1.default.query({ client: trx }).where('id', existingId).where('companiesId', companiesId).firstOrFail()
            : new CommunicationCertificate_1.default();
        certificate.useTransaction(trx);
        certificate.merge({
            companiesId, usrId,
            registeredName, serviceType: Number(data.serviceType), deliveryType: Number(data.deliveryType),
            communicationType: Number(data.communicationType), destinationOffice,
            originOffice: data.originOffice === undefined ? certificate.originOffice ?? '' : originOffice,
            originObs: data.originObs === undefined ? certificate.originObs ?? null : originObs || null,
            destinationObs: destinationObs || null,
            ...(!existingId ? { registrationDate: luxon_1.DateTime.now().setZone('America/Sao_Paulo') } : {}),
        });
        await certificate.save();
        return certificate.id;
    }
    getLatestEmployeeVerification(current, candidate) {
        if (!candidate)
            return current;
        if (!current)
            return candidate;
        const currentTime = new Date(current.date || current.createdAt || 0).getTime();
        const candidateTime = new Date(candidate.date || candidate.createdAt || 0).getTime();
        return candidateTime > currentTime ? candidate : current;
    }
    toNumber(v) {
        if (v === null || v === undefined || v === '')
            return null;
        const n = Number(v);
        return Number.isFinite(n) ? n : null;
    }
    toBoolean(v, defaultValue = false) {
        if (v === null || v === undefined || v === '')
            return defaultValue;
        if (typeof v === 'boolean')
            return v;
        if (typeof v === 'number')
            return v !== 0;
        return ['true', '1', 'on', 'yes', 'sim'].includes(String(v).trim().toLowerCase());
    }
    normalizeCertificateText(data, fieldName) {
        if (!data || typeof data !== 'object' || Array.isArray(data))
            return data;
        const textFields = {
            marriedCertificate: [
                'type', 'obs', 'churchName', 'churchCity', 'maritalRegime', 'registryOfficePrenup',
                'addresRegistryOfficePrenup', 'cerimonyLocation', 'otherCerimonyLocation', 'nameFormerSpouse',
                'nameFormerSpouse2',
            ],
            secondcopyCertificate: [
                'city1', 'term1', 'city2', 'obs',
            ],
            mandateCertificate: [
                'applicantName', 'applicantCpf', 'applicantWhatsapp', 'applicantPhone', 'applicantEmail',
                'registeredData', 'registeredCity', 'registeredName2', 'obs',
            ],
            communicationCertificate: [
                'registeredName', 'originOffice', 'destinationOffice', 'originObs', 'destinationObs',
            ],
            bornCertificate: [
                'supposedFatherBirthState', 'supposedFatherBirthCity', 'supposedFatherResidenceSubdistrict',
                'dnvNumber', 'dnvMissingReason',
                'naturalnessState', 'naturalnessCity', 'occurrenceLocationType', 'occurrencePlace',
                'occurrenceZipCode', 'occurrenceAddress', 'occurrenceStreetNumber', 'occurrenceDistrict',
                'occurrenceCountry', 'occurrenceState', 'occurrenceCity', 'occurrenceSubdistrict',
                'filiation1BirthState', 'filiation1BirthCity', 'filiation1BirthPlace',
                'filiation1ResidenceCountry', 'filiation1ResidenceSubdistrict', 'filiation2BirthState',
                'filiation2BirthCity', 'filiation2BirthPlace', 'filiation2ResidenceCountry',
                'filiation2ResidenceSubdistrict', 'grandfatherFiliation1', 'grandmotherFiliation1',
                'grandfatherFiliation2', 'grandmotherFiliation2', 'declarantType', 'declarantBirthState',
                'declarantBirthCity', 'declarantResidenceCountry', 'declarantResidenceSubdistrict',
                'electronicAddress', 'phone', 'obs',
            ],
            deathCertificate: [
                'deathDeclarationNumber', 'naturalnessState', 'naturalnessCity', 'ageType', 'maritalStatus',
                'race', 'formerSpouseName', 'formerSpouseTermNumber', 'formerSpouseRegistryOffice',
                'occurrenceLocationType', 'occurrenceZipCode', 'occurrenceAddress', 'occurrenceStreetNumber',
                'occurrenceDistrict', 'occurrenceCountry', 'occurrenceState', 'occurrenceCity',
                'occurrenceSubdistrict', 'deceasedResidenceCountry', 'burialStatus', 'burialWitnesses',
                'burialWitness1Name', 'burialWitness1DocumentType', 'burialWitness1DocumentNumber',
                'burialWitness2Name', 'burialWitness2DocumentType', 'burialWitness2DocumentNumber',
                'burialState', 'burialCity', 'burialPlace', 'burialDoctor', 'funeralHomeName',
                'burialDoctorCrm', 'burialObservation', 'filiation1BirthState', 'filiation1BirthCity',
                'filiation1ResidenceCountry', 'filiation2BirthState', 'filiation2BirthCity',
                'filiation2ResidenceCountry', 'declarantType', 'declarantBirthState', 'declarantBirthCity',
                'declarantResidenceCountry', 'electronicAddress', 'phone', 'obs',
            ],
        };
        const personFields = [
            'name', 'nameMarried', 'cpf', 'gender', 'maritalStatus', 'placeBirth', 'nationality',
            'occupation', 'zipCode', 'address', 'streetNumber', 'streetComplement', 'district', 'city',
            'state', 'documentType', 'documentNumber', 'phone', 'cellphone', 'email', 'mother', 'father',
        ];
        const personRelations = {
            marriedCertificate: ['groom', 'fatherGroom', 'motherGroom', 'bride', 'fatherBride', 'motherBride', 'witness1', 'witness2'],
            secondcopyCertificate: ['applicantPerson', 'registered1Person', 'registered2Person'],
            bornCertificate: ['registered', 'filiation1', 'filiation2', 'supposedFather', 'declarant'],
            deathCertificate: ['deceased', 'filiation1', 'filiation2', 'declarant'],
        };
        const clean = (target, fields) => {
            if (!target || typeof target !== 'object' || Array.isArray(target))
                return;
            for (const field of fields) {
                if (typeof target[field] === 'string') {
                    target[field] = target[field].replace(/[^\S\r\n]+$/u, '');
                }
            }
        };
        clean(data, textFields[fieldName] ?? []);
        for (const relation of personRelations[fieldName] ?? [])
            clean(data[relation], personFields);
        if (fieldName === 'deathCertificate' && Array.isArray(data.deathChildren)) {
            for (const child of data.deathChildren)
                clean(child, ['name']);
        }
        return data;
    }
    parseJsonFieldOrFail(response, raw, fieldName) {
        if (raw === null || raw === undefined || raw === '')
            return null;
        if (typeof raw === 'object')
            return this.normalizeCertificateText(raw, fieldName);
        if (typeof raw === 'string') {
            const trimmed = raw.trim();
            if (trimmed === '[object Object]') {
                response.badRequest({
                    message: `${fieldName} inválido: veio como "[object Object]". No front, envie JSON.stringify(${fieldName}).`,
                });
                return null;
            }
            try {
                return this.normalizeCertificateText(JSON.parse(trimmed), fieldName);
            }
            catch {
                response.badRequest({ message: `${fieldName} inválido (JSON malformado)` });
                return null;
            }
        }
        response.badRequest({ message: `${fieldName} inválido: tipo inesperado` });
        return null;
    }
    normalizeOptionalCpf(person) {
        if (!person)
            return person;
        if (typeof person.cpf === 'string') {
            const cpf = person.cpf.replace(/\D/g, '').trim();
            person.cpf = cpf === '' ? null : cpf;
        }
        return person;
    }
    normalizeCpfValue(value) {
        const cpf = String(value ?? '').replace(/\D/g, '').trim();
        return cpf === '' ? null : cpf;
    }
    normalizeDateBoundary(value, boundary) {
        if (value === null || value === undefined || value === '')
            return null;
        const raw = String(value).trim();
        let date = luxon_1.DateTime.fromISO(raw, { zone: 'America/Sao_Paulo' });
        if (!date.isValid) {
            date = luxon_1.DateTime.fromFormat(raw, 'dd/MM/yyyy', { zone: 'America/Sao_Paulo' });
        }
        if (!date.isValid)
            return raw;
        const normalized = boundary === 'start'
            ? date.startOf('day')
            : date.endOf('day');
        return normalized.toFormat('yyyy-LL-dd HH:mm:ss');
    }
    async upsertPerson(personData, companiesId, trx, publicSubmission = false) {
        if (!personData)
            return null;
        const hasAny = String(personData?.name ?? '').trim() !== '' ||
            String(personData?.cpf ?? '').trim() !== '' ||
            String(personData?.occupation ?? '').trim() !== '' ||
            String(personData?.phone ?? '').trim() !== '' ||
            String(personData?.zipCode ?? '').trim() !== '' ||
            String(personData?.address ?? '').trim() !== '' ||
            String(personData?.dateDeath ?? '').trim() !== '' ||
            personData?.deceased === true ||
            (!publicSubmission && this.toNumber(personData?.id) !== null);
        if (!hasAny)
            return null;
        const personId = publicSubmission ? null : this.toNumber(personData?.id);
        const cpf = this.normalizeCpfValue(personData?.cpf);
        let person;
        if (personId) {
            person = await Person_1.default.query({ client: trx })
                .where('companies_id', companiesId)
                .where('id', personId)
                .firstOrFail();
        }
        else {
            const existingByCpf = cpf?.length === 11
                ? await Person_1.default.query({ client: trx })
                    .where('companies_id', companiesId)
                    .where('cpf', cpf)
                    .first()
                : null;
            if (publicSubmission && existingByCpf)
                return existingByCpf;
            person = existingByCpf ?? new Person_1.default();
        }
        person.useTransaction(trx);
        const payload = {
            companiesId,
            name: personData.name ?? '',
            nameMarried: personData.nameMarried ?? '',
            cpf: this.normalizeCpfValue(personData.cpf),
            gender: personData.gender ?? '',
            deceased: personData.deceased ?? false,
            dateBirth: personData.dateBirth
                ? luxon_1.DateTime.fromISO(String(personData.dateBirth))
                : null,
            dateDeath: personData.dateDeath
                ? luxon_1.DateTime.fromISO(String(personData.dateDeath))
                : null,
            maritalStatus: personData.maritalStatus ?? '',
            illiterate: personData.illiterate ?? false,
            placeBirth: personData.placeBirth ?? '',
            nationality: personData.nationality ?? '',
            occupationId: personData.occupationId ?? null,
            zipCode: personData.zipCode ?? '',
            address: personData.address ?? '',
            streetNumber: personData.streetNumber ?? '',
            streetComplement: personData.streetComplement ?? '',
            district: personData.district ?? '',
            city: personData.city ?? '',
            state: personData.state ?? '',
            documentType: personData.documentType ?? '',
            documentNumber: personData.documentNumber ?? '',
            phone: personData.phone ?? '',
            cellphone: personData.cellphone ?? '',
            email: personData.email ?? '',
            mother: personData.mother ?? '',
            father: personData.father ?? '',
            inactive: personData.inactive ?? false,
        };
        if (String(personData.occupation ?? '').trim() !== '') {
            payload.occupation = personData.occupation;
        }
        if (!personId && person.id) {
            for (const field of Object.keys(payload)) {
                const value = payload[field];
                if (value === '' || value === null || value === undefined || value === false) {
                    payload[field] = person[field];
                }
            }
        }
        person.merge(payload);
        await person.save();
        return person;
    }
    async saveMarriage(marriedData, companiesId, usrId, trx) {
        try {
            const existingId = this.toNumber(marriedData.id);
            const existingCertificate = existingId
                ? await MarriedCertificate_1.default.query({ client: trx })
                    .where('id', existingId).where('companiesId', companiesId).first()
                : null;
            if (existingId && !existingCertificate) {
                throw new BadRequestException_1.default('Certidão de casamento não encontrada para esta empresa.', 422, 'marriage_certificate_link_invalid');
            }
            const marriedCertificate = existingCertificate ?? new MarriedCertificate_1.default();
            marriedCertificate.useTransaction(trx);
            const groom = await this.upsertPerson(marriedData.groom, companiesId, trx);
            if (!groom)
                throw new Error('Groom (noivo) é obrigatório');
            const fatherGroom = await this.upsertPerson(marriedData.fatherGroom, companiesId, trx);
            const motherGroom = await this.upsertPerson(marriedData.motherGroom, companiesId, trx);
            const bride = await this.upsertPerson(marriedData.bride, companiesId, trx);
            if (!bride)
                throw new Error('Bride (noiva) é obrigatória');
            const fatherBride = await this.upsertPerson(marriedData.fatherBride, companiesId, trx);
            const motherBride = await this.upsertPerson(marriedData.motherBride, companiesId, trx);
            const witness1 = await this.upsertPerson(marriedData.witness1, companiesId, trx);
            const witness2 = await this.upsertPerson(marriedData.witness2, companiesId, trx);
            marriedCertificate.merge({
                companiesId,
                usrId: usrId ?? null,
                groomPersonId: groom.id,
                fatherGroomPersonId: fatherGroom?.id ?? null,
                motherGroomPersonId: motherGroom?.id ?? null,
                bridePersonId: bride.id,
                fahterBridePersonId: fatherBride?.id ?? null,
                motherBridePersonId: motherBride?.id ?? null,
                witnessPersonId: witness1?.id ?? null,
                witness2PersonId: witness2?.id ?? null,
                statusId: marriedData.statusId ?? null,
                dthrSchedule: marriedData.dthrSchedule && String(marriedData.dthrSchedule).trim() !== ''
                    ? luxon_1.DateTime.fromISO(marriedData.dthrSchedule, { zone: 'America/Sao_Paulo' })
                    : null,
                dateMarriedReal: marriedData.dateMarriedReal && String(marriedData.dateMarriedReal).trim() !== ''
                    ? luxon_1.DateTime.fromISO(marriedData.dateMarriedReal, { zone: 'America/Sao_Paulo' })
                    : null,
                dthrMarriage: marriedData.dthrMarriage ? luxon_1.DateTime.fromISO(marriedData.dthrMarriage) : null,
                type: marriedData.type ?? '',
                obs: marriedData.obs ?? '',
                churchName: marriedData.churchName ?? '',
                churchCity: marriedData.churchCity ?? '',
                maritalRegime: marriedData.maritalRegime ?? '',
                prenup: marriedData.prenup ?? false,
                registryOfficePrenup: marriedData.registryOfficePrenup ?? '',
                addresRegistryOfficePrenup: marriedData.addresRegistryOfficePrenup ?? '',
                bookRegistryOfficePrenup: marriedData.bookRegistryOfficePrenup ?? null,
                sheetRegistryOfficePrenup: marriedData.sheetRegistryOfficePrenup ?? null,
                dthrPrenup: marriedData.dthrPrenup ?? null,
                documentScheduleDate: marriedData.documentScheduleDate && String(marriedData.documentScheduleDate).trim() !== ''
                    ? luxon_1.DateTime.fromISO(marriedData.documentScheduleDate, { zone: 'America/Sao_Paulo' })
                    : null,
                cerimonyLocation: marriedData.cerimonyLocation ?? '',
                otherCerimonyLocation: marriedData.otherCerimonyLocation ?? '',
                nameFormerSpouse: marriedData.nameFormerSpouse ?? '',
                dthrDivorceSpouse: marriedData.dthrDivorceSpouse ?? null,
                nameFormerSpouse2: marriedData.nameFormerSpouse2 ?? '',
                dthrDivorceSpouse2: marriedData.dthrDivorceSpouse2 ?? null,
                inactive: marriedData.inactive ?? false,
                statusForm: marriedData.statusForm ?? '',
            });
            await marriedCertificate.save();
            return marriedCertificate.id;
        }
        catch (error) {
            console.error('ERRO AO SALVAR MARRIAGE:', error);
            throw error;
        }
    }
    async saveSecondcopy(secondData, companiesId, usrId, trx) {
        try {
            const toId = (v) => {
                if (v === null || v === undefined || v === '')
                    return null;
                const n = Number(v);
                return Number.isFinite(n) && n > 0 ? n : null;
            };
            const resolvePersonId = async (idField, personObj) => {
                if (personObj && (personObj.id || personObj.name || personObj.cpf)) {
                    const p = await this.upsertPerson(personObj, companiesId, trx);
                    if (p?.id)
                        return p.id;
                }
                const id = this.toNumber(idField);
                return id ?? null;
            };
            const applicantPersonObj = secondData?.applicantPerson ?? null;
            const registered1PersonObj = secondData?.registered1Person ?? null;
            const registered2PersonObj = secondData?.registered2Person ?? null;
            const applicantId = await resolvePersonId(secondData?.applicant, applicantPersonObj);
            if (!applicantId)
                throw new Error('Applicant (requerente) é obrigatório');
            const registered1Id = await resolvePersonId(secondData?.registered1, registered1PersonObj);
            if (!registered1Id)
                throw new Error('Registered1 (registrado 1) é obrigatório');
            const registered2Id = await resolvePersonId(secondData?.registered2, registered2PersonObj);
            const secondcopyId = toId(secondData?.id);
            let secondcopy;
            if (secondcopyId) {
                secondcopy = await SecondcopyCertificate_1.default.findOrFail(secondcopyId, { client: trx });
            }
            else {
                secondcopy = new SecondcopyCertificate_1.default();
            }
            secondcopy.useTransaction(trx);
            secondcopy.merge({
                companiesId,
                documenttypeId: secondData?.documenttypeId ?? null,
                paymentMethod: secondData?.paymentMethod ?? null,
                applicant: applicantId,
                registered1: registered1Id,
                typebookId: secondData.typebookId ?? null,
                book1: secondData?.book1 ?? null,
                sheet1: secondData?.sheet1 ?? null,
                city1: secondData?.city1 ?? null,
                term1: secondData?.term1 ?? null,
                registered2: registered2Id ?? null,
                book2: secondData?.book2 ?? null,
                sheet2: secondData?.sheet2 ?? null,
                city2: secondData?.city2 ?? null,
                obs: secondData?.obs ?? null,
                inactive: secondData?.inactive ?? null,
            });
            await secondcopy.save();
            return secondcopy.id;
        }
        catch (error) {
            console.error('ERRO AO SALVAR SECONDCOPY:', error);
            throw error;
        }
    }
    async saveBorn(bornData, companiesId, usrId, trx, publicSubmission = false) {
        try {
            const bornCertificateId = publicSubmission ? null : this.toNumber(bornData.id);
            const existingCertificate = bornCertificateId
                ? await BornCertificate_1.default.query({ client: trx })
                    .where('id', bornCertificateId).where('companiesId', companiesId).first()
                : null;
            if (bornCertificateId && !existingCertificate) {
                throw new BadRequestException_1.default('Certidão de nascimento não encontrada para esta empresa.', 422, 'birth_certificate_link_invalid');
            }
            const bornCertificate = existingCertificate ?? new BornCertificate_1.default();
            bornCertificate.useTransaction(trx);
            const registered = await this.upsertPerson(bornData.registered, companiesId, trx, publicSubmission);
            if (!registered)
                throw new Error('Registered (registrado) é obrigatório');
            const filiation1 = await this.upsertPerson(bornData.filiation1, companiesId, trx, publicSubmission);
            const filiation2 = await this.upsertPerson(bornData.filiation2, companiesId, trx, publicSubmission);
            const supposedFatherEnabled = this.toBoolean(bornData.supposedFatherEnabled);
            const supposedFatherHasResidence = supposedFatherEnabled && this.toBoolean(bornData.supposedFatherHasResidence);
            const supposedFatherData = bornData.supposedFather && !supposedFatherHasResidence
                ? { ...bornData.supposedFather, zipCode: '', address: '', streetNumber: '', district: '', city: '', state: '' }
                : bornData.supposedFather;
            const supposedFather = supposedFatherEnabled
                ? await this.upsertPerson(supposedFatherData, companiesId, trx, publicSubmission)
                : null;
            const declarant = await this.upsertPerson(bornData.declarant, companiesId, trx, publicSubmission);
            bornCertificate.merge({
                companiesId,
                usrId: usrId ?? null,
                registeredPersonId: registered.id,
                filiation1PersonId: filiation1?.id ?? null,
                filiation2PersonId: filiation2?.id ?? null,
                supposedFatherPersonId: supposedFather?.id ?? null,
                supposedFatherEnabled,
                supposedFatherNameAltered: supposedFatherEnabled && this.toBoolean(bornData.supposedFatherNameAltered),
                supposedFatherOtherOccupation: supposedFatherEnabled && this.toBoolean(bornData.supposedFatherOtherOccupation),
                supposedFatherBirthState: supposedFatherEnabled ? bornData.supposedFatherBirthState ?? '' : '',
                supposedFatherBirthCity: supposedFatherEnabled ? bornData.supposedFatherBirthCity ?? '' : '',
                supposedFatherHasResidence,
                supposedFatherResidenceSubdistrict: supposedFatherHasResidence
                    ? bornData.supposedFatherResidenceSubdistrict ?? '' : '',
                declarantPersonId: declarant?.id ?? null,
                statusId: bornData.statusId ?? null,
                registeredNameAltered: bornData.registeredNameAltered ?? false,
                birthDate: bornData.birthDate ? luxon_1.DateTime.fromISO(String(bornData.birthDate)) : null,
                birthTime: bornData.birthTime ?? null,
                birthTimeIgnored: bornData.birthTimeIgnored ?? false,
                twins: bornData.multipleBirthType ? bornData.multipleBirthType !== 'Não' : bornData.twins ?? false,
                multipleBirthType: bornData.multipleBirthType ?? (bornData.twins ? 'Gêmeo' : 'Não'),
                dnvNumber: bornData.dnvNumber ?? '',
                dnvNotFound: bornData.dnvNotFound ?? false,
                dnvMissingReason: bornData.dnvMissingReason ?? '',
                naturalnessState: bornData.naturalnessState ?? '',
                naturalnessCity: bornData.naturalnessCity ?? '',
                occurrenceLocationType: bornData.occurrenceLocationType ?? '',
                occurrencePlace: bornData.occurrencePlace ?? '',
                occurrenceZipCode: bornData.occurrenceZipCode ?? '',
                occurrenceAddress: bornData.occurrenceAddress ?? '',
                occurrenceStreetNumber: bornData.occurrenceStreetNumber ?? '',
                occurrenceDistrict: bornData.occurrenceDistrict ?? '',
                occurrenceCountry: bornData.occurrenceCountry ?? '',
                occurrenceState: bornData.occurrenceState ?? '',
                occurrenceCity: bornData.occurrenceCity ?? '',
                occurrenceSubdistrict: bornData.occurrenceSubdistrict ?? '',
                filiation1ConsideredMother: bornData.filiation1ConsideredMother ?? false,
                filiation1NameAltered: bornData.filiation1NameAltered ?? false,
                filiation1OtherOccupation: bornData.filiation1OtherOccupation ?? false,
                filiation1BirthState: bornData.filiation1BirthState ?? '',
                filiation1BirthCity: bornData.filiation1BirthCity ?? '',
                filiation1BirthPlace: bornData.filiation1BirthPlace ?? '',
                filiation1ResidenceCountry: bornData.filiation1ResidenceCountry ?? '',
                filiation1ResidenceSubdistrict: bornData.filiation1ResidenceSubdistrict ?? '',
                filiation2ConsideredMother: bornData.filiation2ConsideredMother ?? false,
                filiation2NameAltered: bornData.filiation2NameAltered ?? false,
                filiation2OtherOccupation: bornData.filiation2OtherOccupation ?? false,
                filiation2BirthState: bornData.filiation2BirthState ?? '',
                filiation2BirthCity: bornData.filiation2BirthCity ?? '',
                filiation2BirthPlace: bornData.filiation2BirthPlace ?? '',
                filiation2ResidenceCountry: bornData.filiation2ResidenceCountry ?? '',
                filiation2ResidenceSubdistrict: bornData.filiation2ResidenceSubdistrict ?? '',
                grandfatherFiliation1: bornData.grandfatherFiliation1 ?? '',
                grandmotherFiliation1: bornData.grandmotherFiliation1 ?? '',
                grandfatherFiliation2: bornData.grandfatherFiliation2 ?? '',
                grandmotherFiliation2: bornData.grandmotherFiliation2 ?? '',
                declarantType: bornData.declarantType ?? '',
                declarantOtherOccupation: bornData.declarantOtherOccupation ?? false,
                declarantBirthState: bornData.declarantBirthState ?? '',
                declarantBirthCity: bornData.declarantBirthCity ?? '',
                declarantResidenceCountry: bornData.declarantResidenceCountry ?? '',
                declarantResidenceSubdistrict: bornData.declarantResidenceSubdistrict ?? '',
                electronicAddress: bornData.electronicAddress ?? '',
                phone: bornData.phone ?? '',
                obs: bornData.obs ?? '',
                inactive: bornData.inactive ?? false,
                statusForm: bornData.statusForm ?? 'draft',
            });
            await bornCertificate.save();
            return bornCertificate.id;
        }
        catch (error) {
            console.error('ERRO AO SALVAR BORN:', error);
            throw error;
        }
    }
    async saveDeath(deathData, companiesId, usrId, trx, publicSubmission = false) {
        try {
            const deathCertificateId = publicSubmission ? null : this.toNumber(deathData.id);
            const existingCertificate = deathCertificateId
                ? await DeathCertificate_1.default.query({ client: trx })
                    .where('id', deathCertificateId).where('companiesId', companiesId).first()
                : null;
            if (deathCertificateId && !existingCertificate) {
                throw new BadRequestException_1.default('Certidão de óbito não encontrada para esta empresa.', 422, 'death_certificate_link_invalid');
            }
            const deathCertificate = existingCertificate ?? new DeathCertificate_1.default();
            deathCertificate.useTransaction(trx);
            const deceasedUnknown = this.toBoolean(deathData.deceasedUnknown);
            const deceasedData = deathData.deceased
                ? {
                    ...deathData.deceased,
                    deceased: true,
                    dateBirth: deathData.deceased.dateBirth ?? deathData.birthDate ?? null,
                    dateDeath: deathData.deceased.dateDeath ?? deathData.deathDate ?? null,
                    maritalStatus: deathData.deceased.maritalStatus ?? deathData.maritalStatus ?? null,
                }
                : null;
            const deceased = await this.upsertPerson(deceasedData, companiesId, trx, publicSubmission);
            if (!deceased && !deceasedUnknown) {
                throw new Error('Deceased (falecido) é obrigatório');
            }
            const filiation1 = await this.upsertPerson(deathData.filiation1, companiesId, trx, publicSubmission);
            const filiation2 = await this.upsertPerson(deathData.filiation2, companiesId, trx, publicSubmission);
            const declarant = await this.upsertPerson(deathData.declarant, companiesId, trx, publicSubmission);
            deathCertificate.merge({
                companiesId,
                usrId: usrId ?? null,
                deceasedPersonId: deceased?.id ?? null,
                filiation1PersonId: filiation1?.id ?? null,
                filiation2PersonId: filiation2?.id ?? null,
                declarantPersonId: declarant?.id ?? null,
                statusId: this.toNumber(deathData.statusId),
                deathDeclarationNumber: deathData.deathDeclarationNumber ?? '',
                deathDeclarationNotFound: this.toBoolean(deathData.deathDeclarationNotFound),
                deceasedUnknown,
                naturalnessState: deathData.naturalnessState ?? '',
                naturalnessCity: deathData.naturalnessCity ?? '',
                birthDate: deathData.birthDate ? luxon_1.DateTime.fromISO(String(deathData.birthDate)) : null,
                deathDate: deathData.deathDate ? luxon_1.DateTime.fromISO(String(deathData.deathDate)) : null,
                deathDateUnknown: this.toBoolean(deathData.deathDateUnknown),
                deathTime: deathData.deathTime ?? null,
                deathTimeUnknown: this.toBoolean(deathData.deathTimeUnknown),
                age: this.toNumber(deathData.age),
                ageType: deathData.ageType ?? '',
                stableUnion: this.toBoolean(deathData.stableUnion),
                maritalStatus: deathData.maritalStatus ?? '',
                race: deathData.race ?? '',
                otherOccupation: this.toBoolean(deathData.otherOccupation),
                formerSpouseName: deathData.formerSpouseName ?? '',
                formerSpouseBookNumber: this.toNumber(deathData.formerSpouseBookNumber),
                formerSpouseSheetNumber: this.toNumber(deathData.formerSpouseSheetNumber),
                formerSpouseTermNumber: deathData.formerSpouseTermNumber ?? '',
                formerSpouseRegistryOffice: deathData.formerSpouseRegistryOffice ?? '',
                occurrenceFoundAlive: this.toBoolean(deathData.occurrenceFoundAlive),
                occurrenceLocationType: deathData.occurrenceLocationType ?? '',
                occurrenceZipCode: deathData.occurrenceZipCode ?? '',
                occurrenceAddress: deathData.occurrenceAddress ?? '',
                occurrenceStreetNumber: deathData.occurrenceStreetNumber ?? '',
                occurrenceDistrict: deathData.occurrenceDistrict ?? '',
                occurrenceCountry: deathData.occurrenceCountry ?? '',
                occurrenceState: deathData.occurrenceState ?? '',
                occurrenceCity: deathData.occurrenceCity ?? '',
                occurrenceSubdistrict: deathData.occurrenceSubdistrict ?? '',
                deceasedResidenceCountry: deathData.deceasedResidenceCountry ?? '',
                burialStatus: deathData.burialStatus ?? '',
                cremationManifestation: this.toBoolean(deathData.cremationManifestation),
                burialWitnesses: deathData.burialWitnesses ?? '',
                burialWitnessesEnabled: this.toBoolean(deathData.burialWitnessesEnabled),
                burialWitness1Name: deathData.burialWitness1Name ?? '',
                burialWitness1DocumentType: deathData.burialWitness1DocumentType ?? '',
                burialWitness1DocumentNumber: deathData.burialWitness1DocumentNumber ?? '',
                burialWitness2Name: deathData.burialWitness2Name ?? '',
                burialWitness2DocumentType: deathData.burialWitness2DocumentType ?? '',
                burialWitness2DocumentNumber: deathData.burialWitness2DocumentNumber ?? '',
                burialState: deathData.burialState ?? '',
                burialCity: deathData.burialCity ?? '',
                willBeCremated: this.toBoolean(deathData.willBeCremated),
                burialPlace: deathData.burialPlace ?? '',
                burialDoctor: deathData.burialDoctor ?? '',
                funeralHomeName: deathData.funeralHomeName ?? '',
                burialDoctorCrm: deathData.burialDoctorCrm ?? '',
                burialObservation: deathData.burialObservation ?? '',
                filiation1NaturalnessIgnored: this.toBoolean(deathData.filiation1NaturalnessIgnored),
                filiation1BirthState: deathData.filiation1BirthState ?? '',
                filiation1BirthCity: deathData.filiation1BirthCity ?? '',
                filiation1OtherOccupation: this.toBoolean(deathData.filiation1OtherOccupation),
                filiation1ResidenceCountry: deathData.filiation1ResidenceCountry ?? '',
                filiation2NaturalnessIgnored: this.toBoolean(deathData.filiation2NaturalnessIgnored),
                filiation2BirthState: deathData.filiation2BirthState ?? '',
                filiation2BirthCity: deathData.filiation2BirthCity ?? '',
                filiation2OtherOccupation: this.toBoolean(deathData.filiation2OtherOccupation),
                filiation2ResidenceCountry: deathData.filiation2ResidenceCountry ?? '',
                otherSignificantConditions: deathData.otherSignificantConditions == null ? true : this.toBoolean(deathData.otherSignificantConditions),
                wasVoter: deathData.wasVoter == null ? null : this.toBoolean(deathData.wasVoter),
                leftAssets: deathData.leftAssets == null ? null : this.toBoolean(deathData.leftAssets),
                leftChildren: deathData.leftChildren == null ? null : this.toBoolean(deathData.leftChildren),
                leftWill: deathData.leftWill == null ? null : this.toBoolean(deathData.leftWill),
                minorHeirs: deathData.minorHeirs == null ? null : this.toBoolean(deathData.minorHeirs),
                interdictedHeirs: deathData.interdictedHeirs == null ? null : this.toBoolean(deathData.interdictedHeirs),
                deathChildren: Array.isArray(deathData.deathChildren) ? deathData.deathChildren : [],
                declarantType: deathData.declarantType ?? '',
                declarantOtherOccupation: this.toBoolean(deathData.declarantOtherOccupation),
                declarantBirthState: deathData.declarantBirthState ?? '',
                declarantBirthCity: deathData.declarantBirthCity ?? '',
                declarantResidenceCountry: deathData.declarantResidenceCountry ?? '',
                electronicAddress: deathData.electronicAddress ?? '',
                phone: deathData.phone ?? '',
                obs: deathData.obs ?? '',
                inactive: this.toBoolean(deathData.inactive),
                statusForm: deathData.statusForm ?? 'draft',
            });
            await deathCertificate.save();
            return deathCertificate.id;
        }
        catch (error) {
            console.error('ERRO AO SALVAR DEATH:', error);
            throw error;
        }
    }
    async savePublicVitalCertificate(type, data, companiesId, trx) {
        const clean = { ...data, id: null, inactive: false, statusId: null, statusForm: 'draft' };
        for (const key of ['registered', 'deceased', 'filiation1', 'filiation2', 'supposedFather', 'declarant']) {
            if (clean[key] && typeof clean[key] === 'object')
                clean[key] = { ...clean[key], id: null };
        }
        return type === 'birth'
            ? this.saveBorn(clean, companiesId, null, trx, true)
            : this.saveDeath(clean, companiesId, null, trx, true);
    }
    async index({ auth, request }) {
        const authenticate = await auth.use('api').authenticate();
        const dateStartOrderCertificate = this.normalizeDateBoundary(request.input('dateStartOrderCertificate'), 'start');
        const dateEndOrderCertificate = this.normalizeDateBoundary(request.input('dateEndOrderCertificate'), 'end');
        const bookId = request.input('bookId') || null;
        const bookIds = (request.input('bookIds', []) || [])
            .map((id) => Number(id))
            .filter((id) => Number.isInteger(id) && id > 0);
        const mandateTypeIds = (request.input('mandateTypeIds', []) || [])
            .map((id) => Number(id))
            .filter((id) => Number.isInteger(id) && id >= 1 && id <= 15);
        const documenttypeIds = (request.input('documenttypeIds', []) || [])
            .map((id) => Number(id))
            .filter((id) => Number.isInteger(id) && id > 0);
        const typebookIdInput = Number(request.input('typebookId'));
        const typebookId = Number.isInteger(typebookIdInput) && typebookIdInput > 0 ? typebookIdInput : null;
        const onlyBookId = bookIds.length ? (bookIds.length === 1 ? bookIds[0] : null) : bookId;
        const cpf = request.input('cpf')
            ? String(request.input('cpf')).replace(/\D/g, '')
            : null;
        const name = request.input('name')
            ? String(request.input('name')).trim()
            : null;
        const term = request.input('term') !== undefined && request.input('term') !== null && String(request.input('term')).trim() !== ''
            ? String(request.input('term')).trim()
            : null;
        const securitySheet = request.input('securitySheet')
            ? String(request.input('securitySheet')).trim()
            : null;
        const habilitationProccess = request.input('habilitationProccess')
            ? String(request.input('habilitationProccess')).trim()
            : null;
        const page = Number(request.input('page', 1)) || 1;
        const perPageInput = Number(request.input('perPage', 50)) || 50;
        const perPage = perPageInput > 100 ? 100 : perPageInput;
        const freeReceipt = request.input('freeReceipt');
        const stampStatus = request.input('stampStatus');
        const stampStatuses = (Array.isArray(stampStatus) ? stampStatus : [stampStatus])
            .filter((status) => ['sealed', 'unsealed', 'withoutReceipt'].includes(status));
        const dateStartReceipt = this.normalizeDateBoundary(request.input('dateStartReceipt'), 'start');
        const dateEndReceipt = this.normalizeDateBoundary(request.input('dateEndReceipt'), 'end');
        const dateStartProtocol = this.normalizeDateBoundary(request.input('dateStartProtocol'), 'start');
        const dateEndProtocol = this.normalizeDateBoundary(request.input('dateEndProtocol'), 'end');
        const dateStartStamp = this.normalizeDateBoundary(request.input('dateStartStamp'), 'start');
        const dateEndStamp = this.normalizeDateBoundary(request.input('dateEndStamp'), 'end');
        const dateStartPrevision = this.normalizeDateBoundary(request.input('dateStartPrevision'), 'start');
        const dateEndPrevision = this.normalizeDateBoundary(request.input('dateEndPrevision'), 'end');
        const dateStartMarriage = this.normalizeDateBoundary(request.input('dateStartMarriage'), 'start');
        const dateEndMarriage = this.normalizeDateBoundary(request.input('dateEndMarriage'), 'end');
        const dateStartDocumentSchedule = this.normalizeDateBoundary(request.input('dateStartDocumentSchedule'), 'start');
        const dateEndDocumentSchedule = this.normalizeDateBoundary(request.input('dateEndDocumentSchedule'), 'end');
        const tributationList = (request.input('tributationIds', []) || [])
            .map((id) => Number(id))
            .filter((id) => !Number.isNaN(id));
        const serviceList = (request.input('serviceIds', []) || [])
            .map((id) => Number(id))
            .filter((id) => !Number.isNaN(id));
        const receiptId = request.input('receiptId') || null;
        const receiptIdStart = Number(request.input('receiptIdStart'));
        const receiptIdEnd = Number(request.input('receiptIdEnd'));
        const hasReceiptIdStart = Number.isSafeInteger(receiptIdStart) && receiptIdStart > 0;
        const hasReceiptIdEnd = Number.isSafeInteger(receiptIdEnd) && receiptIdEnd > 0;
        const employeeVerificationIds = (request.input('employeeVerificationIds', []) || [])
            .map((id) => Number(id))
            .filter((id) => Number.isInteger(id) && id > 0);
        const employeeVerificationId = Number(request.input('employeeVerificationId'));
        if (Number.isInteger(employeeVerificationId) && employeeVerificationId > 0) {
            employeeVerificationIds.push(employeeVerificationId);
        }
        const employeeVerificationCertificateIds = (request.input('employeeVerificationCertificateIds', []) || [])
            .map((id) => Number(id))
            .filter((id) => Number.isInteger(id) && id > 0);
        const employeeVerificationReceiptIds = (request.input('employeeVerificationReceiptIds', []) || [])
            .map((id) => Number(id))
            .filter((id) => Number.isInteger(id) && id > 0);
        const employeeVerificationReceiptItem = Number(request.input('employeeVerificationReceiptItem'));
        const emolumentCode = request.input('emolumentCode') || null;
        const origin = request.input('origin') || null;
        const orderCertificateId = request.input('id') || null;
        const codeStart = Number(request.input('codeStart'));
        const codeEnd = Number(request.input('codeEnd'));
        const inactive = this.toBoolean(request.input('inactive'));
        const withAverbations = this.toBoolean(request.input('withAverbations'));
        const query = OrderCertificate_1.default.query()
            .if(orderCertificateId, (orderQuery) => orderQuery.where('order_certificates.id', orderCertificateId))
            .preload('book', (query) => query.select('id', 'name'))
            .preload('marriedCertificate', (query) => {
            query.select('id', 'groomPersonId', 'bridePersonId', 'documentScheduleDate', 'dateMarriedReal');
            query.preload('groom', (q) => q.select('name', 'cpf'));
            query.preload('bride', (q) => q.select('name', 'cpf'));
        })
            .preload('bornCertificate', (query) => {
            query.select('id', 'registeredPersonId', 'birthDate');
            query.preload('registered', (q) => q.select('name', 'cpf'));
        })
            .preload('deathCertificate', (query) => {
            query.select('id', 'deceasedPersonId', 'deathDate');
            query.preload('deceased', (q) => q.select('name', 'cpf'));
        })
            .preload('secondcopyCertificate', (q) => {
            q.where('companies_id', authenticate.companies_id).select([
                'id', 'companies_id', 'documenttype_id', 'payment_method',
                'applicant', 'registered1', 'registered2', 'typebook_id',
                'book1', 'sheet1', 'term1', 'city1', 'book2', 'sheet2', 'city2',
                'inactive', 'created_at', 'updated_at',
            ]);
            q.preload('typebook', (typebookQuery) => {
                typebookQuery.where('companies_id', authenticate.companies_id).select('id', 'name', 'books_id');
                typebookQuery.preload('book', (bookQuery) => bookQuery.select('id', 'description'));
            });
            q.preload('applicantPerson', (p) => p.select('name', 'cpf'));
            q.preload('registered1Person', (p) => p.select('name', 'cpf'));
            q.preload('registered2Person', (p) => p.select('name', 'cpf'));
        })
            .preload('document', (q) => {
            q.select(['id', 'order_certificate_id', 'typebooks_id', 'bookrecords_id', 'companies_id']);
        })
            .where('companies_id', authenticate.companies_id)
            .where('order_certificates.inactive', inactive);
        if (withAverbations) {
            query.whereHas('averbations');
        }
        const hasCodeStart = Number.isSafeInteger(codeStart) && codeStart > 0;
        const hasCodeEnd = Number.isSafeInteger(codeEnd) && codeEnd > 0;
        if (hasCodeStart && hasCodeEnd) {
            query.andWhere('order_certificates.id', '>=', codeStart);
            query.andWhere('order_certificates.id', '<=', codeEnd);
        }
        else if (hasCodeStart) {
            query.andWhere('order_certificates.id', codeStart);
        }
        else if (hasCodeEnd) {
            query.andWhere('order_certificates.id', '<=', codeEnd);
        }
        if (dateStartOrderCertificate)
            query.andWhere('created_at', '>=', dateStartOrderCertificate);
        if (dateEndOrderCertificate) {
            query.andWhere('created_at', '<=', dateEndOrderCertificate);
        }
        if (bookIds.length)
            query.whereIn('book_id', bookIds);
        else if (bookId)
            query.andWhere('book_id', bookId);
        if (term) {
            const searchableBookIds = (bookIds.length ? bookIds : [2, 21, 24]).filter((id) => [2, 21, 24].includes(id));
            query.where((q) => {
                if (searchableBookIds.includes(2)) {
                    q.orWhere((marriage) => marriage.where('book_id', 2).whereHas('marriedCertificate', (certificate) => {
                        certificate.where('term1', term);
                    }));
                }
                if (searchableBookIds.includes(21)) {
                    q.orWhere((secondcopy) => secondcopy.where('book_id', 21).whereHas('secondcopyCertificate', (certificate) => {
                        certificate.where('term1', term);
                    }));
                }
                if (searchableBookIds.includes(24)) {
                    q.orWhere((mandate) => mandate.where('book_id', 24).whereHas('mandateCertificate', (certificate) => {
                        certificate.where('term_number', term);
                    }));
                }
                if (!searchableBookIds.length)
                    q.where('order_certificates.id', -1);
            });
        }
        if (mandateTypeIds.length) {
            query.where('book_id', 24).whereHas('mandateCertificate', (mandate) => {
                mandate.whereIn('mandate_type', mandateTypeIds);
            });
        }
        if (documenttypeIds.length) {
            query.where('book_id', 21).whereHas('secondcopyCertificate', (secondCopy) => {
                secondCopy.whereIn('documenttype_id', documenttypeIds);
            });
        }
        if (typebookId) {
            query.where('book_id', 21).whereHas('secondcopyCertificate', (secondCopy) => {
                secondCopy.where('typebook_id', typebookId);
            });
        }
        if (origin && ['internal', 'public'].includes(origin)) {
            query.andWhere('origin', origin);
        }
        if (hasReceiptIdStart && hasReceiptIdEnd) {
            query.whereHas('receipt', (r) => {
                r.whereBetween('id', [receiptIdStart, receiptIdEnd]);
            });
        }
        else if (hasReceiptIdStart) {
            query.whereHas('receipt', (r) => {
                r.where('id', receiptIdStart);
            });
        }
        else if (hasReceiptIdEnd) {
            query.whereHas('receipt', (r) => {
                r.where('id', '<=', receiptIdEnd);
            });
        }
        else if (receiptId) {
            query.whereHas('receipt', (r) => {
                r.where('id', receiptId);
            });
        }
        if (freeReceipt === 'true') {
            query.whereHas('receipt', (r) => {
                r.whereHas('service', (service) => service.where('free', true))
                    .where((activeReceipt) => activeReceipt.whereNull('status').orWhereNotIn('status', ['EXCLUIDO', 'CANCELADO']));
            });
        }
        else if (freeReceipt === 'false') {
            query.whereHas('receipt', (r) => {
                r.where('free', false).whereHas('items', (item) => item.where('amount', '>', 0))
                    .where((activeReceipt) => activeReceipt.whereNull('status').orWhereNotIn('status', ['EXCLUIDO', 'CANCELADO']));
            });
        }
        if (stampStatuses.length) {
            query.where((statuses) => {
                if (stampStatuses.includes('withoutReceipt')) {
                    statuses.orWhereDoesntHave('receipt', (receipt) => {
                        receipt.where((activeReceipt) => activeReceipt.whereNull('status').orWhereNotIn('status', ['EXCLUIDO', 'CANCELADO'])).where((dates) => dates.whereNotNull('date_protocol').orWhereNotNull('date_stamp'));
                    });
                }
                if (stampStatuses.includes('sealed') || stampStatuses.includes('unsealed')) {
                    statuses.orWhereHas('receipt', (r) => {
                        r.where((activeReceipt) => activeReceipt.whereNull('status').orWhereNotIn('status', ['EXCLUIDO', 'CANCELADO'])).where((dates) => {
                            if (stampStatuses.includes('sealed'))
                                dates.orWhereNotNull('date_stamp');
                            if (stampStatuses.includes('unsealed'))
                                dates.orWhere((unsealed) => unsealed.whereNotNull('date_protocol').whereNull('date_stamp'));
                        });
                    });
                }
            });
        }
        if (securitySheet) {
            query.whereHas('receipt', (r) => {
                r.where('security_sheet', 'like', `%${securitySheet}%`);
            });
        }
        if (habilitationProccess) {
            query.whereHas('receipt', (r) => {
                r.where('habilitation_proccess', 'like', `%${habilitationProccess}%`);
            });
        }
        if (tributationList.length) {
            query.whereHas('receipt', (r) => {
                r.whereIn('tributation_id', tributationList);
            });
        }
        if (serviceList.length) {
            query.whereHas('receipt', (r) => {
                r.whereIn('service_id', serviceList);
            });
        }
        if (dateStartReceipt || dateEndReceipt) {
            query.whereHas('receipt', (r) => {
                if (dateStartReceipt)
                    r.where('financial_finalized_at', '>=', dateStartReceipt);
                if (dateEndReceipt)
                    r.where('financial_finalized_at', '<=', dateEndReceipt);
            });
        }
        if (dateStartProtocol || dateEndProtocol) {
            query.whereHas('receipt', (r) => {
                if (dateStartProtocol) {
                    r.where('date_protocol', '>=', dateStartProtocol);
                }
                if (dateEndProtocol) {
                    r.where('date_protocol', '<=', dateEndProtocol);
                }
            });
        }
        if (dateStartStamp || dateEndStamp) {
            query.whereHas('receipt', (r) => {
                if (dateStartStamp) {
                    r.where('date_stamp', '>=', dateStartStamp);
                }
                if (dateEndStamp) {
                    r.where('date_stamp', '<=', dateEndStamp);
                }
            });
        }
        if (dateStartPrevision || dateEndPrevision) {
            query.whereHas('receipt', (r) => {
                if (dateStartPrevision) {
                    r.where('date_prevision', '>=', dateStartPrevision);
                }
                if (dateEndPrevision) {
                    r.where('date_prevision', '<=', dateEndPrevision);
                }
            });
        }
        if (dateStartMarriage || dateEndMarriage) {
            query.whereHas('marriedCertificate', (mc) => {
                if (dateStartMarriage) {
                    mc.where('dateMarriedReal', '>=', dateStartMarriage);
                }
                if (dateEndMarriage) {
                    mc.where('dateMarriedReal', '<=', dateEndMarriage);
                }
            });
        }
        if (dateStartDocumentSchedule || dateEndDocumentSchedule) {
            query.whereHas('marriedCertificate', (mc) => {
                if (dateStartDocumentSchedule) {
                    mc.where('documentScheduleDate', '>=', dateStartDocumentSchedule);
                }
                if (dateEndDocumentSchedule) {
                    mc.where('documentScheduleDate', '<=', dateEndDocumentSchedule);
                }
            });
        }
        if (employeeVerificationIds.length) {
            query.where((q) => {
                q.whereHas('receipt', (r) => {
                    r.whereHas('employeeVerificationXReceipts', (evxr) => {
                        evxr
                            .whereIn('employeeVerificationId', employeeVerificationIds)
                            .where('companiesId', authenticate.companies_id);
                    });
                });
                q.orWhereHas('marriedCertificate', (mc) => {
                    mc.whereHas('employeeVerificationXCertificates', (evxc) => {
                        evxc
                            .whereIn('employeeVerificationId', employeeVerificationIds)
                            .where('companiesId', authenticate.companies_id);
                    });
                });
                q.orWhereHas('bornCertificate', (bc) => {
                    bc.whereHas('employeeVerificationXCertificates', (evxc) => {
                        evxc
                            .whereIn('employeeVerificationId', employeeVerificationIds)
                            .where('companiesId', authenticate.companies_id);
                    });
                });
                q.orWhereHas('deathCertificate', (dc) => {
                    dc.whereHas('employeeVerificationXCertificates', (evxc) => {
                        evxc
                            .whereIn('employeeVerificationId', employeeVerificationIds)
                            .where('companiesId', authenticate.companies_id);
                    });
                });
                q.orWhere((mandate) => mandate.where('book_id', 24).whereHas('mandateCertificate', (mc) => {
                    mc.whereHas('employeeVerificationXCertificates', (evxc) => {
                        evxc.whereIn('employeeVerificationId', employeeVerificationIds).where('companiesId', authenticate.companies_id);
                    });
                }));
            });
        }
        if (employeeVerificationCertificateIds.length) {
            query.where((q) => {
                q.whereHas('marriedCertificate', (mc) => mc.whereHas('employeeVerificationXCertificates', (evxc) => {
                    evxc.whereIn('employeeVerificationId', employeeVerificationCertificateIds)
                        .where('companiesId', authenticate.companies_id)
                        .whereHas('employeeVerification', (ev) => ev.where('local', 'certificate'));
                }));
                q.orWhereHas('bornCertificate', (bc) => bc.whereHas('employeeVerificationXCertificates', (evxc) => {
                    evxc.whereIn('employeeVerificationId', employeeVerificationCertificateIds)
                        .where('companiesId', authenticate.companies_id)
                        .whereHas('employeeVerification', (ev) => ev.where('local', 'certificate'));
                }));
                q.orWhereHas('deathCertificate', (dc) => dc.whereHas('employeeVerificationXCertificates', (evxc) => {
                    evxc.whereIn('employeeVerificationId', employeeVerificationCertificateIds)
                        .where('companiesId', authenticate.companies_id)
                        .whereHas('employeeVerification', (ev) => ev.where('local', 'certificate'));
                }));
                q.orWhere((mandate) => mandate.where('book_id', 24).whereHas('mandateCertificate', (mc) => {
                    mc.whereHas('employeeVerificationXCertificates', (evxc) => {
                        evxc.whereIn('employeeVerificationId', employeeVerificationCertificateIds)
                            .where('companiesId', authenticate.companies_id)
                            .whereHas('employeeVerification', (ev) => ev.where('local', 'certificate'));
                    });
                }));
            });
        }
        const hasEmployeeVerificationReceiptItem = Number.isInteger(employeeVerificationReceiptItem) && employeeVerificationReceiptItem > 0;
        if (hasEmployeeVerificationReceiptItem) {
            query.whereHas('receipt', (r) => {
                r.where((activeReceipt) => activeReceipt.whereNull('status').orWhereNotIn('status', ['EXCLUIDO', 'CANCELADO']));
                r.whereNotExists((latestReceipt) => {
                    latestReceipt
                        .from('receipts as later_receipts')
                        .whereColumn('later_receipts.order_certificate_id', 'receipts.order_certificate_id')
                        .whereColumn('later_receipts.companies_id', 'receipts.companies_id')
                        .whereColumn('later_receipts.id', '>', 'receipts.id')
                        .where((activeReceipt) => activeReceipt.whereNull('later_receipts.status').orWhereNotIn('later_receipts.status', ['EXCLUIDO', 'CANCELADO']));
                });
                r.whereHas('employeeVerificationXReceipts', (evxr) => {
                    evxr.where('companiesId', authenticate.companies_id)
                        .where('item', employeeVerificationReceiptItem)
                        .whereHas('employeeVerification', (ev) => ev.where('local', 'receipt'));
                    if (employeeVerificationReceiptIds.length) {
                        evxr.whereIn('employeeVerificationId', employeeVerificationReceiptIds);
                    }
                });
                r.whereDoesntHave('employeeVerificationXReceipts', (evxr) => {
                    evxr.where('item', '>', employeeVerificationReceiptItem)
                        .where('companiesId', authenticate.companies_id)
                        .whereHas('employeeVerification', (ev) => ev.where('local', 'receipt'));
                });
            });
        }
        else if (employeeVerificationReceiptIds.length) {
            query.whereHas('receipt', (r) => r.whereHas('employeeVerificationXReceipts', (evxr) => {
                evxr.whereIn('employeeVerificationId', employeeVerificationReceiptIds)
                    .where('companiesId', authenticate.companies_id)
                    .whereHas('employeeVerification', (ev) => ev.where('local', 'receipt'));
            }));
        }
        if (emolumentCode) {
            query.whereHas('receipt', (r) => {
                r.where((activeReceipt) => activeReceipt.whereNull('status').orWhereNotIn('status', ['EXCLUIDO', 'CANCELADO']));
                r.whereHas('items', (it) => {
                    it.whereHas('emolument', (e) => {
                        e.where('code', emolumentCode);
                        e.where('companiesId', authenticate.companies_id);
                    });
                });
            });
        }
        if (cpf && Number(onlyBookId) === 24) {
            query.whereHas('mandateCertificate', (mc) => mc.where('applicant_cpf', cpf));
        }
        if (cpf && Number(onlyBookId) === 25)
            query.where('book_id', -1);
        if (cpf && Number(onlyBookId) !== 24 && Number(onlyBookId) !== 25) {
            query.whereNot('book_id', 25);
            query.where((q) => {
                q.whereHas('marriedCertificate', (mc) => {
                    mc
                        .whereHas('groom', (g) => {
                        g.where('cpf', cpf);
                    })
                        .orWhereHas('bride', (b) => {
                        b.where('cpf', cpf);
                    });
                });
                q.orWhereHas('deathCertificate', (dc) => {
                    dc
                        .whereHas('deceased', (p) => {
                        p.where('cpf', cpf);
                    })
                        .orWhereHas('filiation1', (p) => {
                        p.where('cpf', cpf);
                    })
                        .orWhereHas('filiation2', (p) => {
                        p.where('cpf', cpf);
                    })
                        .orWhereHas('declarant', (p) => {
                        p.where('cpf', cpf);
                    });
                });
                q.orWhereHas('bornCertificate', (bc) => {
                    bc
                        .whereHas('registered', (p) => {
                        p.where('cpf', cpf);
                    })
                        .orWhereHas('filiation1', (p) => {
                        p.where('cpf', cpf);
                    })
                        .orWhereHas('filiation2', (p) => {
                        p.where('cpf', cpf);
                    })
                        .orWhereHas('declarant', (p) => {
                        p.where('cpf', cpf);
                    });
                });
                q.orWhereHas('secondcopyCertificate', (sc) => {
                    sc
                        .whereHas('applicantPerson', (p) => {
                        p.where('cpf', cpf);
                    })
                        .orWhereHas('registered1Person', (p) => {
                        p.where('cpf', cpf);
                    })
                        .orWhereHas('registered2Person', (p) => {
                        p.where('cpf', cpf);
                    });
                });
                q.orWhere((mandate) => mandate.where('book_id', 24).whereHas('mandateCertificate', (mc) => mc.where('applicant_cpf', cpf)));
            });
        }
        if (name) {
            const likeName = `%${name}%`;
            const searchableBookIds = (bookIds.length ? bookIds : [2, 3, 4, 21, 24, 25])
                .filter((id) => [2, 3, 4, 21, 24, 25].includes(id));
            if (!searchableBookIds.length) {
                query.where('id', -1);
            }
            else
                query.where((q) => {
                    if (searchableBookIds.includes(2)) {
                        q.orWhere((marriage) => marriage.where('book_id', 2).whereHas('marriedCertificate', (mc) => {
                            mc
                                .whereHas('groom', (g) => g.where('name', 'like', likeName))
                                .orWhereHas('bride', (b) => b.where('name', 'like', likeName));
                        }));
                    }
                    if (searchableBookIds.includes(3)) {
                        q.orWhere((birth) => birth.where('book_id', 3).whereHas('bornCertificate', (bc) => {
                            bc.whereHas('registered', (p) => p.where('name', 'like', likeName));
                        }));
                    }
                    if (searchableBookIds.includes(4)) {
                        q.orWhere((death) => death.where('book_id', 4).whereHas('deathCertificate', (dc) => {
                            dc.whereHas('deceased', (p) => p.where('name', 'like', likeName));
                        }));
                    }
                    if (searchableBookIds.includes(21)) {
                        q.orWhere((secondcopy) => secondcopy.where('book_id', 21).whereHas('secondcopyCertificate', (sc) => {
                            sc
                                .whereHas('registered1Person', (p) => p.where('name', 'like', likeName))
                                .orWhereHas('registered2Person', (p) => p.where('name', 'like', likeName));
                        }));
                    }
                    if (searchableBookIds.includes(24)) {
                        q.orWhere((mandate) => mandate.where('book_id', 24).whereHas('mandateCertificate', (mc) => {
                            mc.where('registered_data', 'like', likeName);
                        }));
                    }
                    if (searchableBookIds.includes(25)) {
                        q.orWhere((communication) => communication.where('book_id', 25).whereHas('communicationCertificate', (cc) => {
                            cc.where('registered_name', 'like', likeName);
                        }));
                    }
                });
        }
        const paginated = await query
            .orderBy('created_at', 'desc')
            .orderBy('id', 'desc')
            .paginate(page, perPage);
        const orders = paginated.all();
        const orderIds = orders.map((order) => Number(order.id));
        const receiptsByOrder = new Map();
        const receipts = orderIds.length
            ? await Receipt_1.default.query()
                .where('companiesId', authenticate.companies_id)
                .whereIn('orderCertificateId', orderIds)
                .where((receipt) => receipt.whereNull('status').orWhereNotIn('status', ['EXCLUIDO', 'CANCELADO']))
                .select([
                'id',
                'order_certificate_id',
                'date_prevision',
                'time_prevision',
                'date_protocol',
                'date_stamp',
                'service_id',
                'user_id',
                'tributation_id',
                'free',
                'stamps',
                'date_marriage',
                'security_sheet',
                'habilitation_proccess',
                'status',
                'financial_finalized_at',
                'created_at',
            ])
                .preload('tributation', (q) => q.select(['id', 'description']))
                .preload('service', (q) => q.select(['id', 'description', 'free']))
                .preload('items', (itemsQuery) => {
                itemsQuery
                    .select(['receipt_id', 'emolument_id', 'qtde', 'amount'])
                    .preload('emolument', (q) => q.select(['code', 'arquivamento']));
            })
                .orderBy('id', 'asc')
            : [];
        receipts.forEach((receipt) => {
            const orderId = Number(receipt.orderCertificateId);
            const orderReceipts = receiptsByOrder.get(orderId) ?? [];
            orderReceipts.push(receipt);
            receiptsByOrder.set(orderId, orderReceipts);
        });
        const marriedCertificateIds = orders
            .filter((order) => Number(order.bookId) === 2 && order.certificateId)
            .map((order) => order.certificateId);
        const bornCertificateIds = orders
            .filter((order) => Number(order.bookId) === 3 && order.certificateId)
            .map((order) => order.certificateId);
        const deathCertificateIds = orders
            .filter((order) => Number(order.bookId) === 4 && order.certificateId)
            .map((order) => order.certificateId);
        const mandateCertificateIds = orders
            .filter((order) => Number(order.bookId) === 24 && order.certificateId)
            .map((order) => order.certificateId);
        const secondcopyCertificateIds = orders
            .filter((order) => Number(order.bookId) === 21 && order.certificateId)
            .map((order) => order.certificateId);
        const communicationCertificateIds = orders
            .filter((order) => Number(order.bookId) === 25 && order.certificateId)
            .map((order) => order.certificateId);
        const receiptIds = receipts.map((receipt) => Number(receipt.id));
        const marriedImageCounts = new Map();
        const bornImageCounts = new Map();
        const deathImageCounts = new Map();
        const mandateImageCounts = new Map();
        const latestEmployeeVerificationByMarriedCertificate = new Map();
        const latestEmployeeVerificationByBornCertificate = new Map();
        const latestEmployeeVerificationByDeathCertificate = new Map();
        const latestEmployeeVerificationByMandateCertificate = new Map();
        const latestEmployeeVerificationBySecondcopyCertificate = new Map();
        const latestEmployeeVerificationByCommunicationCertificate = new Map();
        const latestEmployeeVerificationByReceipt = new Map();
        const mandateCertificates = new Map();
        const communicationCertificates = new Map();
        if (mandateCertificateIds.length) {
            const mandates = await MandateCertificate_1.default.query()
                .where('companiesId', authenticate.companies_id)
                .whereIn('id', mandateCertificateIds)
                .select(['id', 'registered_data', 'applicant_name']);
            mandates.forEach((mandate) => mandateCertificates.set(mandate.id, mandate.toJSON()));
        }
        if (communicationCertificateIds.length) {
            const communications = await CommunicationCertificate_1.default.query()
                .where('companiesId', authenticate.companies_id)
                .whereIn('id', communicationCertificateIds)
                .select(['id', 'registered_name']);
            communications.forEach((communication) => communicationCertificates.set(communication.id, communication.toJSON()));
        }
        if (marriedCertificateIds.length) {
            const counts = await Database_1.default
                .from('image_certificates')
                .select('married_certificate_id')
                .count('* as total')
                .where('companies_id', authenticate.companies_id)
                .whereIn('married_certificate_id', marriedCertificateIds)
                .groupBy('married_certificate_id');
            counts.forEach((row) => {
                marriedImageCounts.set(Number(row.married_certificate_id), Number(row.total ?? 0));
            });
        }
        if (bornCertificateIds.length) {
            const counts = await Database_1.default
                .from('image_certificates')
                .select('born_certificate_id')
                .count('* as total')
                .where('companies_id', authenticate.companies_id)
                .whereIn('born_certificate_id', bornCertificateIds)
                .groupBy('born_certificate_id');
            counts.forEach((row) => {
                bornImageCounts.set(Number(row.born_certificate_id), Number(row.total ?? 0));
            });
        }
        if (deathCertificateIds.length) {
            const counts = await Database_1.default.from('image_certificates')
                .select('death_certificate_id').count('* as total')
                .where('companies_id', authenticate.companies_id)
                .whereIn('death_certificate_id', deathCertificateIds)
                .groupBy('death_certificate_id');
            counts.forEach((row) => deathImageCounts.set(Number(row.death_certificate_id), Number(row.total ?? 0)));
        }
        if (mandateCertificateIds.length) {
            const counts = await Database_1.default.from('image_certificates')
                .select('mandate_certificate_id').count('* as total')
                .where('companies_id', authenticate.companies_id)
                .whereIn('mandate_certificate_id', mandateCertificateIds)
                .groupBy('mandate_certificate_id');
            counts.forEach((row) => mandateImageCounts.set(Number(row.mandate_certificate_id), Number(row.total ?? 0)));
        }
        if (marriedCertificateIds.length || bornCertificateIds.length || deathCertificateIds.length || mandateCertificateIds.length || secondcopyCertificateIds.length || communicationCertificateIds.length) {
            const certificateVerificationsQuery = Database_1.default
                .from('employee_verification_x_certificates as evxc')
                .leftJoin('employee_verifications as ev', 'ev.id', 'evxc.employee_verification_id')
                .select([
                'evxc.id',
                'evxc.married_certificate_id',
                'evxc.born_certificate_id',
                'evxc.death_certificate_id',
                'evxc.secondcopy_certificate_id',
                'evxc.communication_certificate_id',
                'evxc.status',
                'evxc.date',
                'ev.description',
                'evxc.created_at',
            ])
                .where('evxc.companies_id', authenticate.companies_id);
            if (mandateCertificateIds.length) {
                certificateVerificationsQuery.select('evxc.mandate_certificate_id');
            }
            certificateVerificationsQuery.where((q) => {
                if (marriedCertificateIds.length) {
                    q.whereIn('evxc.married_certificate_id', marriedCertificateIds);
                }
                if (bornCertificateIds.length) {
                    q.orWhereIn('evxc.born_certificate_id', bornCertificateIds);
                }
                if (deathCertificateIds.length) {
                    q.orWhereIn('evxc.death_certificate_id', deathCertificateIds);
                }
                if (mandateCertificateIds.length) {
                    q.orWhereIn('evxc.mandate_certificate_id', mandateCertificateIds);
                }
                if (secondcopyCertificateIds.length) {
                    q.orWhereIn('evxc.secondcopy_certificate_id', secondcopyCertificateIds);
                }
                if (communicationCertificateIds.length) {
                    q.orWhereIn('evxc.communication_certificate_id', communicationCertificateIds);
                }
            });
            const certificateVerifications = await certificateVerificationsQuery;
            certificateVerifications.forEach((row) => {
                const candidate = {
                    id: row.id,
                    status: row.status,
                    observation: row.description,
                    date: row.date,
                    createdAt: row.created_at,
                    source: 'certificate',
                };
                if (row.married_certificate_id) {
                    const marriedCertificateId = Number(row.married_certificate_id);
                    latestEmployeeVerificationByMarriedCertificate.set(marriedCertificateId, this.getLatestEmployeeVerification(latestEmployeeVerificationByMarriedCertificate.get(marriedCertificateId) ?? null, candidate));
                }
                if (row.born_certificate_id) {
                    const bornCertificateId = Number(row.born_certificate_id);
                    latestEmployeeVerificationByBornCertificate.set(bornCertificateId, this.getLatestEmployeeVerification(latestEmployeeVerificationByBornCertificate.get(bornCertificateId) ?? null, candidate));
                }
                if (row.death_certificate_id) {
                    const deathCertificateId = Number(row.death_certificate_id);
                    latestEmployeeVerificationByDeathCertificate.set(deathCertificateId, this.getLatestEmployeeVerification(latestEmployeeVerificationByDeathCertificate.get(deathCertificateId) ?? null, candidate));
                }
                if (row.mandate_certificate_id) {
                    const id = Number(row.mandate_certificate_id);
                    latestEmployeeVerificationByMandateCertificate.set(id, this.getLatestEmployeeVerification(latestEmployeeVerificationByMandateCertificate.get(id) ?? null, candidate));
                }
                if (row.secondcopy_certificate_id) {
                    const id = Number(row.secondcopy_certificate_id);
                    latestEmployeeVerificationBySecondcopyCertificate.set(id, this.getLatestEmployeeVerification(latestEmployeeVerificationBySecondcopyCertificate.get(id) ?? null, candidate));
                }
                if (row.communication_certificate_id) {
                    const id = Number(row.communication_certificate_id);
                    latestEmployeeVerificationByCommunicationCertificate.set(id, this.getLatestEmployeeVerification(latestEmployeeVerificationByCommunicationCertificate.get(id) ?? null, candidate));
                }
            });
        }
        if (receiptIds.length) {
            const receiptVerificationsQuery = Database_1.default
                .from('employee_verification_x_receipts as evxr')
                .leftJoin('employee_verifications as ev', 'ev.id', 'evxr.employee_verification_id')
                .select([
                'evxr.id',
                'evxr.receipt_id',
                'evxr.item',
                'evxr.date',
                'ev.description',
                'evxr.created_at',
            ])
                .where('evxr.companies_id', authenticate.companies_id)
                .whereIn('evxr.receipt_id', receiptIds);
            const receiptVerifications = await receiptVerificationsQuery;
            receiptVerifications.forEach((row) => {
                const receiptId = Number(row.receipt_id);
                const candidate = {
                    id: row.id,
                    item: Number(row.item),
                    status: null,
                    observation: row.description,
                    date: row.date,
                    createdAt: row.created_at,
                    source: 'receipt',
                };
                const current = latestEmployeeVerificationByReceipt.get(receiptId) ?? null;
                if (!current || candidate.item > current.item) {
                    latestEmployeeVerificationByReceipt.set(receiptId, candidate);
                }
            });
        }
        const result = orders.map((order) => {
            const json = order.toJSON();
            const bookId = Number(order.bookId);
            const orderReceipts = receiptsByOrder.get(Number(order.id)) ?? [];
            json.receipts = orderReceipts.map((receipt) => {
                const receiptJson = receipt.toJSON();
                const codeList = (receiptJson.items || [])
                    .map((item) => item.emolument?.code)
                    .filter((code) => !!code)
                    .join(',');
                const arquivamentoQuantity = (receiptJson.items || [])
                    .filter((item) => item.emolument?.arquivamento)
                    .reduce((total, item) => total + Number(item.qtde || 0), 0);
                receiptJson.emolumentCode = codeList;
                receiptJson.total = (receiptJson.items || [])
                    .reduce((total, item) => total + Number(item.amount || 0) * Number(item.qtde || 0), 0);
                receiptJson.arquivamentoQuantity = arquivamentoQuantity;
                receiptJson.latestEmployeeVerificationReceipt =
                    latestEmployeeVerificationByReceipt.get(Number(receipt.id)) ?? null;
                delete receiptJson.items;
                return receiptJson;
            });
            json.receipt = json.receipts[json.receipts.length - 1] ?? null;
            json.receiptNumbers = json.receipts.map((receipt) => Number(receipt.id));
            if (bookId !== 21)
                delete json.secondcopyCertificate;
            if (bookId !== 24)
                delete json.mandateCertificate;
            else
                json.mandateCertificate = mandateCertificates.get(Number(order.certificateId)) ?? null;
            if (bookId !== 25)
                delete json.communicationCertificate;
            else
                json.communicationCertificate = communicationCertificates.get(Number(order.certificateId)) ?? null;
            const imageCertificatesCount = bookId === 3
                ? bornImageCounts.get(Number(order.certificateId)) ?? 0
                : bookId === 4
                    ? deathImageCounts.get(Number(order.certificateId)) ?? 0
                    : bookId === 24
                        ? mandateImageCounts.get(Number(order.certificateId)) ?? 0
                        : bookId === 2
                            ? marriedImageCounts.get(Number(order.certificateId)) ?? 0
                            : 0;
            const certificateVerification = bookId === 3
                ? latestEmployeeVerificationByBornCertificate.get(Number(order.certificateId))
                : bookId === 4
                    ? latestEmployeeVerificationByDeathCertificate.get(Number(order.certificateId))
                    : bookId === 24
                        ? latestEmployeeVerificationByMandateCertificate.get(Number(order.certificateId))
                        : bookId === 21
                            ? latestEmployeeVerificationBySecondcopyCertificate.get(Number(order.certificateId))
                            : bookId === 25
                                ? latestEmployeeVerificationByCommunicationCertificate.get(Number(order.certificateId))
                                : latestEmployeeVerificationByMarriedCertificate.get(Number(order.certificateId));
            const receiptVerification = json.receipt?.id
                ? latestEmployeeVerificationByReceipt.get(Number(json.receipt.id))
                : null;
            const latestEmployeeVerification = this.getLatestEmployeeVerification(certificateVerification ?? null, receiptVerification ?? null);
            json.imageCertificatesCount = imageCertificatesCount;
            json.latestEmployeeVerification = latestEmployeeVerification ?? null;
            json.latestEmployeeVerificationCertificate = certificateVerification ?? null;
            json.latestEmployeeVerificationReceipt = receiptVerification ?? null;
            if (json.marriedCertificate) {
                json.marriedCertificate.imageCertificatesCount = imageCertificatesCount;
            }
            if (json.bornCertificate) {
                json.bornCertificate.imageCertificatesCount = imageCertificatesCount;
            }
            if (json.deathCertificate)
                json.deathCertificate.imageCertificatesCount = imageCertificatesCount;
            if (bookId === 24 && json.mandateCertificate)
                json.mandateCertificate.imageCertificatesCount = imageCertificatesCount;
            return json;
        });
        return {
            meta: paginated.getMeta(),
            data: result,
        };
    }
    async documentImages({ auth, params, response }) {
        const authenticate = await auth.use('api').authenticate();
        const document = await Document_1.default.query()
            .select(['id', 'order_certificate_id', 'typebooks_id', 'bookrecords_id'])
            .where('order_certificate_id', params.id)
            .andWhere('companies_id', authenticate.companies_id)
            .first();
        if (!document) {
            return response.notFound({ message: 'Nenhum documento vinculado a este formulário' });
        }
        const images = await Database_1.default
            .from('indeximages')
            .select(['file_name', 'typebooks_id', 'companies_id', 'bookrecords_id', 'seq'])
            .where('bookrecords_id', document.bookrecords_id)
            .andWhere('companies_id', authenticate.companies_id)
            .orderBy('seq', 'asc');
        return response.ok({
            document,
            data: images,
        });
    }
    async show({ auth, params, request, response }) {
        const authenticate = await auth.use('api').authenticate();
        const book_id = request.input('book_id');
        const query = OrderCertificate_1.default.query()
            .where('id', params.id)
            .andWhere('companies_id', authenticate.companies_id)
            .preload('book', (q) => q.select('id', 'name'));
        if (book_id == 2) {
            query.preload('marriedCertificate', (q) => {
                q.preload('groom', (qq) => qq.select('*'));
                q.preload('motherGroom', (qq) => qq.select('*'));
                q.preload('fatherGroom', (qq) => qq.select('*'));
                q.preload('bride', (qq) => qq.select('*'));
                q.preload('motherBride', (qq) => qq.select('*'));
                q.preload('fatherBride', (qq) => qq.select('*'));
                q.preload('witness1', (qq) => qq.select('*'));
                q.preload('witness2', (qq) => qq.select('*'));
            });
        }
        if (book_id == 3) {
            query.preload('bornCertificate', (q) => {
                q.preload('registered', (qq) => qq.select('*'));
                q.preload('filiation1', (qq) => qq.select('*'));
                q.preload('filiation2', (qq) => qq.select('*'));
                q.preload('supposedFather', (qq) => qq.select('*'));
                q.preload('declarant', (qq) => qq.select('*'));
            });
        }
        if (book_id == 4) {
            query.preload('deathCertificate', (q) => {
                q.preload('deceased', (qq) => qq.select('*'));
                q.preload('filiation1', (qq) => qq.select('*'));
                q.preload('filiation2', (qq) => qq.select('*'));
                q.preload('declarant', (qq) => qq.select('*'));
            });
        }
        if (book_id == 21) {
            query.preload('secondcopyCertificate', (q) => {
                q.preload('applicantPerson', (p) => p.select('*'));
                q.preload('registered1Person', (p) => p.select('*'));
                q.preload('registered2Person', (p) => p.select('*'));
                q.preload('documenttype', (d) => d.select('*'));
            });
        }
        if (book_id == 24)
            query.preload('mandateCertificate', (q) => q.where('companiesId', authenticate.companies_id));
        if (book_id == 25)
            query.preload('communicationCertificate', (q) => q.where('companiesId', authenticate.companies_id));
        if ([2, 3, 4, 21, 24, 25].includes(Number(book_id)))
            query.preload('averbations', (q) => q.orderBy('id', 'asc'));
        const orderCertificate = await query.first();
        if (!orderCertificate) {
            return response.notFound({ message: 'Pedido de certidão não encontrado' });
        }
        return orderCertificate;
    }
    async inactivate({ auth, request, params, response }) {
        const user = await auth.use('api').authenticate();
        const { username, password } = await request.validate({ schema: Validator_1.schema.create({
                username: Validator_1.schema.string({ trim: true }, [Validator_1.rules.maxLength(45)]),
                password: Validator_1.schema.string(),
            }) });
        const authorizer = await User_1.default.query()
            .where('companies_id', user.companies_id)
            .where('username', username).where('status', true).first();
        if (!authorizer || !await Hash_1.default.verify(authorizer.password, password)) {
            throw new BadRequestException_1.default('Usuário ou senha inválidos.', 403, 'order_certificate_inactivate_invalid_credentials');
        }
        if (!authorizer.superuser) {
            const permission = await Groupxpermission_1.default.query()
                .where('usergroup_id', authorizer.usergroup_id)
                .where('permissiongroup_id', 48)
                .where((q) => q.whereNull('companies_id').orWhere('companies_id', user.companies_id))
                .first();
            if (!permission) {
                throw new BadRequestException_1.default('Usuário sem permissão para cancelar recibos e formulários.', 403, 'order_certificate_inactivate_forbidden');
            }
        }
        const orderCertificate = await Database_1.default.transaction(async (trx) => {
            const order = await OrderCertificate_1.default.query({ client: trx })
                .where('id', params.id)
                .where('companies_id', user.companies_id)
                .forUpdate()
                .firstOrFail();
            if (order.inactive) {
                throw new BadRequestException_1.default('Formulário já inativo.', 409, 'order_certificate_inactive');
            }
            const activeReceipts = await Receipt_1.default.query({ client: trx })
                .where('companies_id', user.companies_id)
                .where('order_certificate_id', order.id)
                .where((query) => query.whereNull('status').orWhereNotIn('status', ['EXCLUIDO', 'CANCELADO']));
            if (activeReceipts.some((receipt) => receipt.dateStamp || receipt.stamps?.trim() || receipt.status === 'SELADO')) {
                throw new BadRequestException_1.default('Formulário com recibo selado não pode ser inativado.', 409, 'order_certificate_sealed');
            }
            if (activeReceipts.length) {
                throw new BadRequestException_1.default('Cancele o recibo antes de inativar o formulário.', 409, 'order_certificate_active_receipt');
            }
            order.inactive = true;
            await order.save();
            return order;
        });
        return response.ok(orderCertificate);
    }
    async store({ auth, request, response }) {
        const user = await auth.use('api').authenticate();
        const body = request.body();
        for (const field of ['imageSide', 'image_side', 'imageTerm', 'image_term']) {
            if (typeof body[field] === 'string')
                body[field] = body[field].replace(/[^\S\r\n]+$/u, '');
        }
        const bookId = this.toNumber(body.bookId ?? body.book_id);
        const certificateId = this.toNumber(body.certificateId ?? body.certificate_id);
        const typeCertificate = this.toNumber(body.typeCertificate ?? body.type_certificate);
        if (!bookId) {
            return response.badRequest({ message: 'bookId é obrigatório' });
        }
        if (bookId === 24 && !body.mandateCertificate) {
            return response.status(422).send({ message: 'Dados do formulário Mandados e Outros são obrigatórios' });
        }
        if (bookId === 25 && !body.communicationCertificate) {
            return response.status(422).send({ message: 'Dados do formulário Comunicação são obrigatórios' });
        }
        try {
            const orderCertificate = await Database_1.default.transaction(async (trx) => {
                let finalCertificateId = certificateId ?? null;
                if (bookId === 2 && body.marriedCertificate) {
                    const parsedMarriage = this.parseJsonFieldOrFail(response, body.marriedCertificate, 'marriedCertificate');
                    if (!parsedMarriage)
                        return null;
                    await Validator_1.validator.validate({
                        schema: Validator_1.schema.create({
                            groom: Validator_1.schema.object().members({
                                name: Validator_1.schema.string({ trim: true }),
                                cpf: Validator_1.schema.string({ trim: true }),
                            }),
                            bride: Validator_1.schema.object().members({
                                name: Validator_1.schema.string({ trim: true }),
                                cpf: Validator_1.schema.string({ trim: true }),
                            }),
                        }),
                        data: parsedMarriage,
                        messages: {
                            'groom.required': 'O noivo é obrigatório',
                            'groom.name.required': 'Nome do noivo é obrigatório',
                            'groom.cpf.required': 'CPF do noivo é obrigatório',
                            'bride.required': 'A noiva é obrigatória',
                            'bride.name.required': 'Nome da noiva é obrigatório',
                            'bride.cpf.required': 'CPF da noiva é obrigatório',
                        },
                    });
                    finalCertificateId = await this.saveMarriage(parsedMarriage, user.companies_id, user.id, trx);
                }
                if (bookId === 3 && body.bornCertificate) {
                    const parsedBorn = this.parseJsonFieldOrFail(response, body.bornCertificate, 'bornCertificate');
                    if (!parsedBorn)
                        return null;
                    await Validator_1.validator.validate({
                        schema: Validator_1.schema.create({
                            registered: Validator_1.schema.object().members({
                                name: Validator_1.schema.string({ trim: true }),
                            }),
                        }),
                        data: parsedBorn,
                        messages: {
                            'registered.required': 'O registrado é obrigatório',
                            'registered.name.required': 'Nome do registrado é obrigatório',
                        },
                    });
                    finalCertificateId = await this.saveBorn(parsedBorn, user.companies_id, user.id, trx);
                }
                if (bookId === 4 && body.deathCertificate) {
                    const parsedDeath = this.parseJsonFieldOrFail(response, body.deathCertificate, 'deathCertificate');
                    if (!parsedDeath)
                        return null;
                    const deceased = this.normalizeOptionalCpf(parsedDeath.deceased);
                    if (!parsedDeath.deceasedUnknown) {
                        await Validator_1.validator.validate({
                            schema: Validator_1.schema.create({
                                deceased: Validator_1.schema.object().members({
                                    name: Validator_1.schema.string({ trim: true }),
                                }),
                            }),
                            data: { deceased },
                            messages: {
                                'deceased.required': 'O falecido é obrigatório',
                                'deceased.name.required': 'Nome do falecido é obrigatório',
                            },
                        });
                    }
                    parsedDeath.deceased = deceased;
                    finalCertificateId = await this.saveDeath(parsedDeath, user.companies_id, user.id, trx);
                }
                if (bookId === 21 && (body.secondcopyCertificate || body.secondCopyCertificate)) {
                    const rawSecond = body.secondcopyCertificate ?? body.secondCopyCertificate;
                    const parsedSecond = this.parseJsonFieldOrFail(response, rawSecond, 'secondcopyCertificate');
                    if (!parsedSecond)
                        return null;
                    const applicant = this.normalizeOptionalCpf(parsedSecond?.applicantPerson ?? parsedSecond?.applicant);
                    const registered1 = this.normalizeOptionalCpf(parsedSecond?.registered1Person ?? parsedSecond?.registered1);
                    await Validator_1.validator.validate({
                        schema: Validator_1.schema.create({
                            applicant: Validator_1.schema.object().members({
                                name: Validator_1.schema.string({ trim: true }),
                                cpf: Validator_1.schema.string.optional({ trim: true }, [Validator_1.rules.regex(/^\d{11}$/)]),
                            }),
                            registered1: Validator_1.schema.object().members({
                                name: Validator_1.schema.string({ trim: true }),
                                cpf: Validator_1.schema.string.optional({ trim: true }, [Validator_1.rules.regex(/^\d{11}$/)]),
                            }),
                        }),
                        data: { applicant, registered1 },
                        messages: {
                            'applicant.required': 'O requerente é obrigatório',
                            'applicant.name.required': 'Nome do requerente é obrigatório',
                            'applicant.cpf.regex': 'CPF do requerente inválido',
                            'registered1.required': 'O registrado 1 é obrigatório',
                            'registered1.name.required': 'Nome do registrado 1 é obrigatório',
                            'registered1.cpf.regex': 'CPF do registrado 1 inválido',
                        },
                    });
                    finalCertificateId = await this.saveSecondcopy(parsedSecond, user.companies_id, user.id, trx);
                }
                if (bookId === 24 && body.mandateCertificate) {
                    const mandate = this.parseJsonFieldOrFail(response, body.mandateCertificate, 'mandateCertificate');
                    if (!mandate)
                        return null;
                    mandate.id = null;
                    finalCertificateId = await this.saveMandate(mandate, user.companies_id, user.id, trx);
                }
                if (bookId === 25 && body.communicationCertificate) {
                    const communication = this.parseJsonFieldOrFail(response, body.communicationCertificate, 'communicationCertificate');
                    if (!communication)
                        return null;
                    communication.id = null;
                    finalCertificateId = await this.saveCommunication(communication, user.companies_id, user.id, trx);
                }
                if (finalCertificateId === null) {
                    return null;
                }
                const oc = new OrderCertificate_1.default();
                oc.useTransaction(trx);
                oc.merge({
                    certificateId: finalCertificateId,
                    bookId,
                    companiesId: user.companies_id,
                    typeCertificate: typeCertificate ?? undefined,
                    imageTypebookId: this.toNumber(body.imageTypebookId ?? body.image_typebook_id),
                    imageBook: this.toNumber(body.imageBook ?? body.image_book),
                    imageSheet: this.toNumber(body.imageSheet ?? body.image_sheet),
                    imageSide: (body.imageSide ?? body.image_side) || null,
                    imageIndexbook: this.toNumber(body.imageIndexbook ?? body.image_indexbook),
                    imageTerm: (body.imageTerm ?? body.image_term) || null,
                });
                await oc.save();
                if ([2, 3, 4, 21, 24, 25].includes(bookId) && !certificateId) {
                    const initialVerification = await EmployeeVerification_1.default.query({ client: trx })
                        .where('companiesId', user.companies_id)
                        .where('local', 'certificate')
                        .where('ordem', 1)
                        .where('inactive', false)
                        .first();
                    if (!initialVerification) {
                        throw new BadRequestException_1.default('Configure uma conferência ativa de ordem 1 para certificados.', 422, 'certificate_initial_verification_missing');
                    }
                    await EmployeeVerificationXCertificate_1.default.create({
                        marriedCertificateId: bookId === 2 ? finalCertificateId : null,
                        bornCertificateId: bookId === 3 ? finalCertificateId : null,
                        deathCertificateId: bookId === 4 ? finalCertificateId : null,
                        secondcopyCertificateId: bookId === 21 ? finalCertificateId : null,
                        mandateCertificateId: bookId === 24 ? finalCertificateId : null,
                        communicationCertificateId: bookId === 25 ? finalCertificateId : null,
                        companiesId: user.companies_id,
                        employeeVerificationId: initialVerification.id,
                        userId: user.id,
                        status: '',
                        date: luxon_1.DateTime.local(),
                    }, { client: trx });
                }
                if ([2, 3, 4, 21, 24, 25].includes(bookId) && body.averbations !== undefined) {
                    await this.saveAverbations(body.averbations, oc.id, user.companies_id, bookId, trx);
                }
                return oc;
            });
            if (!orderCertificate) {
                return response.badRequest({
                    message: 'Não foi possível determinar o ID da certidão. Envie os dados do formulário correspondente ao tipo selecionado.',
                });
            }
            if (orderCertificate.bookId === 2 && orderCertificate.certificateId) {
                const companiesId = user.companies_id;
                const fileFields = [
                    { field: 'DocumentGroom', description: 'DocNoivo' },
                    { field: 'DocumentBride', description: 'DocNoiva' },
                    { field: 'BirthCertificateGroom', description: 'CertidaoNoivo' },
                    { field: 'BirthCertificateBride', description: 'CertidaoNoiva' },
                    { field: 'ProofResidenceGroom', description: 'ResidenciaNoivo' },
                    { field: 'ProofResidenceBride', description: 'ResidenciaNoiva' },
                    { field: 'MarriageCertificateGroom', description: 'CertidaoCasamentoNoivo' },
                    { field: 'MarriageCertificateBride', description: 'CertidaoCasamentoNoiva' },
                    { field: 'DocumentWitness1', description: 'DocTestemunha1' },
                    { field: 'DocumentWitness2', description: 'DocTestemunha2' },
                ];
                const fileOptions = {
                    size: '8mb',
                    extnames: ['jpg', 'png', 'jpeg', 'pdf', 'xls', 'JPG', 'PNG', 'JPEG', 'PDF', 'XLS'],
                };
                for (const cfg of fileFields) {
                    const file = request.file(cfg.field, fileOptions);
                    if (!file)
                        continue;
                    await (0, uploadImages_1.uploadImage)({
                        companiesId,
                        marriedCertificateId: orderCertificate.certificateId,
                        file,
                        description: cfg.description,
                    });
                }
            }
            if (orderCertificate.bookId === 3 && orderCertificate.certificateId) {
                const companiesId = user.companies_id;
                const fileFields = [
                    { field: 'DocumentRegistered', description: 'DocRegistrado' },
                    { field: 'DnvDocument', description: 'DNV' },
                    { field: 'DocumentFiliation1', description: 'DocFiliacao1' },
                    { field: 'ProofResidenceFiliation1', description: 'ResidenciaFiliacao1' },
                    { field: 'DocumentFiliation2', description: 'DocFiliacao2' },
                    { field: 'ProofResidenceFiliation2', description: 'ResidenciaFiliacao2' },
                    { field: 'DocumentDeclarant', description: 'DocDeclarante' },
                    { field: 'ProofResidenceDeclarant', description: 'ResidenciaDeclarante' },
                ];
                const fileOptions = {
                    size: '8mb',
                    extnames: ['jpg', 'png', 'jpeg', 'pdf', 'xls', 'JPG', 'PNG', 'JPEG', 'PDF', 'XLS'],
                };
                for (const cfg of fileFields) {
                    const file = request.file(cfg.field, fileOptions);
                    if (!file)
                        continue;
                    await (0, uploadImages_1.uploadImage)({
                        companiesId,
                        bornCertificateId: orderCertificate.certificateId,
                        file,
                        description: cfg.description,
                    });
                }
            }
            if (orderCertificate.bookId === 4 && orderCertificate.certificateId) {
                for (const cfg of [
                    { field: 'DocumentDeceased', description: 'DocFalecido' },
                    { field: 'DocumentDeclarant', description: 'DocDeclarante' },
                    { field: 'DeathDeclaration', description: 'DeclaracaoObito' },
                ]) {
                    const file = request.file(cfg.field, { size: '8mb', extnames: ['jpg', 'jpeg', 'png', 'pdf'] });
                    if (file)
                        await (0, uploadImages_1.uploadImage)({ companiesId: user.companies_id, deathCertificateId: orderCertificate.certificateId, file, description: cfg.description });
                }
            }
            if (orderCertificate.bookId === 24 && orderCertificate.certificateId) {
                const files = request.files('MandateAttachments', { size: '8mb', extnames: ['jpg', 'png', 'jpeg', 'pdf', 'xls'] });
                for (const file of files)
                    await (0, uploadImages_1.uploadImage)({ companiesId: user.companies_id, mandateCertificateId: orderCertificate.certificateId, file, description: 'AnexoMandado' });
            }
            if (orderCertificate.bookId === 21 && orderCertificate.certificateId) {
                const files = request.files('SecondcopyAttachments', { size: '8mb', extnames: ['jpg', 'png', 'jpeg', 'pdf'] });
                for (const file of files)
                    await (0, uploadImages_1.uploadImage)({ companiesId: user.companies_id, secondcopyCertificateId: orderCertificate.certificateId, file, description: 'Anexo2Via' });
            }
            if (orderCertificate.bookId === 25 && orderCertificate.certificateId) {
                const files = request.files('CommunicationAttachments', { size: '8mb', extnames: ['jpg', 'png', 'jpeg', 'pdf', 'xls'] });
                for (const file of files)
                    await (0, uploadImages_1.uploadImage)({ companiesId: user.companies_id, communicationCertificateId: orderCertificate.certificateId, file, description: 'AnexoComunicacao' });
            }
            await orderCertificate.load('book');
            if (orderCertificate.bookId === 2)
                await orderCertificate.load('marriedCertificate');
            if (orderCertificate.bookId === 3)
                await orderCertificate.load('bornCertificate');
            if (orderCertificate.bookId === 4)
                await orderCertificate.load('deathCertificate');
            if (orderCertificate.bookId === 21)
                await orderCertificate.load('secondcopyCertificate');
            if (orderCertificate.bookId === 24)
                await orderCertificate.load('mandateCertificate');
            if ([2, 3, 4, 21, 24, 25].includes(orderCertificate.bookId))
                await orderCertificate.load('averbations');
            if (orderCertificate.bookId === 25)
                await orderCertificate.load('communicationCertificate');
            return response.created(orderCertificate);
        }
        catch (error) {
            if (['marriage_certificate_link_invalid', 'birth_certificate_link_invalid', 'death_certificate_link_invalid'].includes(error.code))
                throw error;
            if (error.code === 'certificate_initial_verification_missing')
                return response.status(422).send({ message: error.message });
            if (String(error.message || '').startsWith('Averbações:'))
                return response.status(422).send({ message: error.message });
            if (String(error.message || '').startsWith('Mandado:'))
                return response.status(422).send({ message: error.message });
            if (String(error.message || '').startsWith('Comunicação:'))
                return response.status(422).send({ message: error.message });
            if (error.code === 'E_VALIDATION_FAILURE') {
                return response.status(422).send({ errors: error.messages.errors });
            }
            console.error('❌ ERRO STORE:', error);
            return response.internalServerError({ message: 'Erro ao criar pedido de certidão' });
        }
    }
    async update({ auth, params, request, response }) {
        const user = await auth.use('api').authenticate();
        const orderCertificate = await OrderCertificate_1.default.find(params.id);
        if (!orderCertificate || orderCertificate.companiesId !== user.companies_id) {
            return response.notFound({ message: 'Pedido não encontrado' });
        }
        if (orderCertificate.inactive) {
            return response.status(409).send({ message: 'Formulário inativo não pode ser alterado.' });
        }
        const body = request.body();
        for (const field of ['imageSide', 'image_side', 'imageTerm', 'image_term']) {
            if (typeof body[field] === 'string')
                body[field] = body[field].replace(/[^\S\r\n]+$/u, '');
        }
        const bookId = this.toNumber(body.bookId ?? body.book_id);
        const certificateIdFromBody = this.toNumber(body.certificateId ?? body.certificate_id);
        const typeCertificate = this.toNumber(body.typeCertificate ?? body.type_certificate);
        if (!bookId) {
            return response.badRequest({ message: 'bookId é obrigatório' });
        }
        if (([24, 25].includes(bookId) || [24, 25].includes(orderCertificate.bookId)) && bookId !== orderCertificate.bookId) {
            return response.status(422).send({ message: 'Não é permitido alterar o tipo deste pedido' });
        }
        if (bookId === 25 && !body.communicationCertificate) {
            return response.status(422).send({ message: 'Dados do formulário Comunicação são obrigatórios' });
        }
        if (bookId === 25 && certificateIdFromBody !== null && certificateIdFromBody !== orderCertificate.certificateId) {
            return response.status(422).send({ message: 'O vínculo da comunicação não pode ser alterado' });
        }
        try {
            await Database_1.default.transaction(async (trx) => {
                const lockedOrder = await OrderCertificate_1.default.query({ client: trx })
                    .where('id', orderCertificate.id).where('companies_id', user.companies_id).forUpdate().firstOrFail();
                if (lockedOrder.inactive) {
                    throw new BadRequestException_1.default('Formulário inativo não pode ser alterado.', 409, 'order_certificate_inactive');
                }
                if ((bookId === 2 || lockedOrder.bookId === 2) && bookId !== lockedOrder.bookId) {
                    throw new BadRequestException_1.default('Não é permitido alterar o tipo deste pedido.', 422, 'marriage_certificate_link_invalid');
                }
                if (bookId === 2 && (!lockedOrder.certificateId ||
                    (certificateIdFromBody !== null && certificateIdFromBody !== lockedOrder.certificateId))) {
                    throw new BadRequestException_1.default('O vínculo da certidão de casamento não pode ser alterado.', 422, 'marriage_certificate_link_invalid');
                }
                if ((bookId === 3 || lockedOrder.bookId === 3) && bookId !== lockedOrder.bookId) {
                    throw new BadRequestException_1.default('Não é permitido alterar o tipo deste pedido.', 422, 'birth_certificate_link_invalid');
                }
                if (bookId === 3 && (!lockedOrder.certificateId ||
                    (certificateIdFromBody !== null && certificateIdFromBody !== lockedOrder.certificateId))) {
                    throw new BadRequestException_1.default('O vínculo da certidão de nascimento não pode ser alterado.', 422, 'birth_certificate_link_invalid');
                }
                if ((bookId === 4 || lockedOrder.bookId === 4) && bookId !== lockedOrder.bookId) {
                    throw new BadRequestException_1.default('Não é permitido alterar o tipo deste pedido.', 422, 'death_certificate_link_invalid');
                }
                if (bookId === 4 && (!lockedOrder.certificateId ||
                    (certificateIdFromBody !== null && certificateIdFromBody !== lockedOrder.certificateId))) {
                    throw new BadRequestException_1.default('O vínculo da certidão de óbito não pode ser alterado.', 422, 'death_certificate_link_invalid');
                }
                orderCertificate.useTransaction(trx);
                const patch = {
                    bookId,
                    companiesId: user.companies_id,
                    typeCertificate: typeCertificate ?? undefined,
                };
                if ([2, 3, 4].includes(bookId))
                    patch.certificateId = lockedOrder.certificateId;
                else if (certificateIdFromBody !== null)
                    patch.certificateId = certificateIdFromBody;
                for (const [camel, snake, column] of [
                    ['imageTypebookId', 'image_typebook_id', 'imageTypebookId'],
                    ['imageBook', 'image_book', 'imageBook'],
                    ['imageSheet', 'image_sheet', 'imageSheet'],
                    ['imageIndexbook', 'image_indexbook', 'imageIndexbook'],
                ]) {
                    if (body[camel] !== undefined || body[snake] !== undefined) {
                        patch[column] = this.toNumber(body[camel] ?? body[snake]);
                    }
                }
                if (body.imageSide !== undefined || body.image_side !== undefined)
                    patch.imageSide = (body.imageSide ?? body.image_side) || null;
                if (body.imageTerm !== undefined || body.image_term !== undefined)
                    patch.imageTerm = (body.imageTerm ?? body.image_term) || null;
                orderCertificate.merge(patch);
                await orderCertificate.save();
                if (Object.keys(patch).some((field) => field.startsWith('image'))) {
                    await Database_1.default.from('receipts')
                        .useTransaction(trx)
                        .where('companies_id', user.companies_id)
                        .where('order_certificate_id', orderCertificate.id)
                        .update({
                        typebook_id: orderCertificate.imageTypebookId,
                        book: orderCertificate.imageBook,
                        sheet: orderCertificate.imageSheet,
                        side: orderCertificate.imageSide,
                    });
                }
                if (bookId === 2 && body.marriedCertificate) {
                    const parsedMarriage = this.parseJsonFieldOrFail(response, body.marriedCertificate, 'marriedCertificate');
                    if (!parsedMarriage)
                        return;
                    const marriedCertificateId = this.toNumber(parsedMarriage.id);
                    if (marriedCertificateId !== null && marriedCertificateId !== lockedOrder.certificateId) {
                        throw new BadRequestException_1.default('A certidão de casamento informada não pertence a este pedido.', 422, 'marriage_certificate_link_invalid');
                    }
                    parsedMarriage.id = lockedOrder.certificateId;
                    await this.saveMarriage(parsedMarriage, user.companies_id, user.id, trx);
                }
                if (bookId === 3 && body.bornCertificate) {
                    const parsedBorn = this.parseJsonFieldOrFail(response, body.bornCertificate, 'bornCertificate');
                    if (!parsedBorn)
                        return;
                    await Validator_1.validator.validate({
                        schema: Validator_1.schema.create({
                            registered: Validator_1.schema.object().members({
                                name: Validator_1.schema.string({ trim: true }),
                            }),
                        }),
                        data: parsedBorn,
                        messages: {
                            'registered.required': 'O registrado é obrigatório',
                            'registered.name.required': 'Nome do registrado é obrigatório',
                        },
                    });
                    const bornCertificateId = this.toNumber(parsedBorn.id);
                    if (bornCertificateId !== null && bornCertificateId !== lockedOrder.certificateId) {
                        throw new BadRequestException_1.default('A certidão de nascimento informada não pertence a este pedido.', 422, 'birth_certificate_link_invalid');
                    }
                    parsedBorn.id = lockedOrder.certificateId;
                    await this.saveBorn(parsedBorn, user.companies_id, user.id, trx);
                }
                if (bookId === 4 && body.deathCertificate) {
                    const parsedDeath = this.parseJsonFieldOrFail(response, body.deathCertificate, 'deathCertificate');
                    if (!parsedDeath)
                        return;
                    const deceased = this.normalizeOptionalCpf(parsedDeath.deceased);
                    if (!parsedDeath.deceasedUnknown) {
                        await Validator_1.validator.validate({
                            schema: Validator_1.schema.create({
                                deceased: Validator_1.schema.object().members({
                                    name: Validator_1.schema.string({ trim: true }),
                                }),
                            }),
                            data: { deceased },
                            messages: {
                                'deceased.required': 'O falecido é obrigatório',
                                'deceased.name.required': 'Nome do falecido é obrigatório',
                            },
                        });
                    }
                    const deathCertificateId = this.toNumber(parsedDeath.id);
                    if (deathCertificateId !== null && deathCertificateId !== lockedOrder.certificateId) {
                        throw new BadRequestException_1.default('A certidão de óbito informada não pertence a este pedido.', 422, 'death_certificate_link_invalid');
                    }
                    parsedDeath.id = lockedOrder.certificateId;
                    parsedDeath.deceased = deceased;
                    await this.saveDeath(parsedDeath, user.companies_id, user.id, trx);
                }
                if (bookId === 21 && (body.secondcopyCertificate || body.secondCopyCertificate || body.secondcopyCertificate)) {
                    const rawSecond = body.secondcopyCertificate ?? body.secondcopyCertificate ?? body.secondCopyCertificate;
                    const parsedSecond = this.parseJsonFieldOrFail(response, rawSecond, 'secondcopyCertificate');
                    if (!parsedSecond)
                        return;
                    const applicant = this.normalizeOptionalCpf(parsedSecond?.applicantPerson ?? parsedSecond?.applicant);
                    const registered1 = this.normalizeOptionalCpf(parsedSecond?.registered1Person ?? parsedSecond?.registered1);
                    await Validator_1.validator.validate({
                        schema: Validator_1.schema.create({
                            applicant: Validator_1.schema.object().members({
                                name: Validator_1.schema.string({ trim: true }),
                                cpf: Validator_1.schema.string.optional({ trim: true }, [Validator_1.rules.regex(/^\d{11}$/)]),
                            }),
                            registered1: Validator_1.schema.object().members({
                                name: Validator_1.schema.string({ trim: true }),
                                cpf: Validator_1.schema.string.optional({ trim: true }, [Validator_1.rules.regex(/^\d{11}$/)]),
                            }),
                        }),
                        data: { applicant, registered1 },
                        messages: {
                            'applicant.required': 'O requerente é obrigatório',
                            'applicant.name.required': 'Nome do requerente é obrigatório',
                            'applicant.cpf.regex': 'CPF do requerente inválido',
                            'registered1.required': 'O registrado 1 é obrigatório',
                            'registered1.name.required': 'Nome do registrado 1 é obrigatório',
                            'registered1.cpf.regex': 'CPF do registrado 1 inválido',
                        },
                    });
                    const secondcopyId = this.toNumber(body.certificateId ?? body.certificate_id) ??
                        orderCertificate.certificateId ??
                        this.toNumber(parsedSecond?.id);
                    if (!secondcopyId) {
                        return response.badRequest({
                            message: 'Não foi possível determinar o ID da certidão (secondcopy). Envie certificateId ou garanta o vínculo no pedido.',
                        });
                    }
                    parsedSecond.id = secondcopyId;
                    const savedSecondcopyId = await this.saveSecondcopy(parsedSecond, user.companies_id, user.id, trx);
                    if (!orderCertificate.certificateId) {
                        orderCertificate.certificateId = savedSecondcopyId;
                        await orderCertificate.save();
                    }
                }
                if (bookId === 24 && body.mandateCertificate) {
                    const mandate = this.parseJsonFieldOrFail(response, body.mandateCertificate, 'mandateCertificate');
                    if (!mandate)
                        return;
                    mandate.id = orderCertificate.certificateId;
                    await this.saveMandate(mandate, user.companies_id, user.id, trx);
                }
                if (bookId === 25 && body.communicationCertificate) {
                    const communication = this.parseJsonFieldOrFail(response, body.communicationCertificate, 'communicationCertificate');
                    if (!communication)
                        return;
                    communication.id = orderCertificate.certificateId;
                    await this.saveCommunication(communication, user.companies_id, user.id, trx);
                }
                if ([2, 3, 4, 21, 24, 25].includes(bookId) && body.averbations !== undefined) {
                    await this.saveAverbations(body.averbations, orderCertificate.id, user.companies_id, bookId, trx);
                }
            });
            if (orderCertificate.bookId === 2 && orderCertificate.certificateId) {
                const companiesId = user.companies_id;
                const fileFields = [
                    { field: 'DocumentGroom', description: 'DocNoivo' },
                    { field: 'DocumentBride', description: 'DocNoiva' },
                    { field: 'BirthCertificateGroom', description: 'CertidaoNoivo' },
                    { field: 'BirthCertificateBride', description: 'CertidaoNoiva' },
                    { field: 'ProofResidenceGroom', description: 'ResidenciaNoivo' },
                    { field: 'ProofResidenceBride', description: 'ResidenciaNoiva' },
                    { field: 'MarriageCertificateGroom', description: 'CertidaoCasamentoNoivo' },
                    { field: 'MarriageCertificateBride', description: 'CertidaoCasamentoNoiva' },
                    { field: 'DocumentWitness1', description: 'DocTestemunha1' },
                    { field: 'DocumentWitness2', description: 'DocTestemunha2' },
                ];
                const fileOptions = {
                    size: '8mb',
                    extnames: ['jpg', 'png', 'jpeg', 'pdf', 'xls', 'JPG', 'PNG', 'JPEG', 'PDF', 'XLS'],
                };
                for (const cfg of fileFields) {
                    const file = request.file(cfg.field, fileOptions);
                    if (!file)
                        continue;
                    await (0, uploadImages_1.uploadImage)({
                        companiesId,
                        marriedCertificateId: orderCertificate.certificateId,
                        file,
                        description: cfg.description,
                    });
                }
            }
            if (orderCertificate.bookId === 3 && orderCertificate.certificateId) {
                const companiesId = user.companies_id;
                const fileFields = [
                    { field: 'DocumentRegistered', description: 'DocRegistrado' },
                    { field: 'DnvDocument', description: 'DNV' },
                    { field: 'DocumentFiliation1', description: 'DocFiliacao1' },
                    { field: 'ProofResidenceFiliation1', description: 'ResidenciaFiliacao1' },
                    { field: 'DocumentFiliation2', description: 'DocFiliacao2' },
                    { field: 'ProofResidenceFiliation2', description: 'ResidenciaFiliacao2' },
                    { field: 'DocumentDeclarant', description: 'DocDeclarante' },
                    { field: 'ProofResidenceDeclarant', description: 'ResidenciaDeclarante' },
                ];
                const fileOptions = {
                    size: '8mb',
                    extnames: ['jpg', 'png', 'jpeg', 'pdf', 'xls', 'JPG', 'PNG', 'JPEG', 'PDF', 'XLS'],
                };
                for (const cfg of fileFields) {
                    const file = request.file(cfg.field, fileOptions);
                    if (!file)
                        continue;
                    await (0, uploadImages_1.uploadImage)({
                        companiesId,
                        bornCertificateId: orderCertificate.certificateId,
                        file,
                        description: cfg.description,
                    });
                }
            }
            if (orderCertificate.bookId === 4 && orderCertificate.certificateId) {
                for (const cfg of [
                    { field: 'DocumentDeceased', description: 'DocFalecido' },
                    { field: 'DocumentDeclarant', description: 'DocDeclarante' },
                    { field: 'DeathDeclaration', description: 'DeclaracaoObito' },
                ]) {
                    const file = request.file(cfg.field, { size: '8mb', extnames: ['jpg', 'jpeg', 'png', 'pdf'] });
                    if (file)
                        await (0, uploadImages_1.uploadImage)({ companiesId: user.companies_id, deathCertificateId: orderCertificate.certificateId, file, description: cfg.description });
                }
            }
            if (orderCertificate.bookId === 24 && orderCertificate.certificateId) {
                const files = request.files('MandateAttachments', { size: '8mb', extnames: ['jpg', 'png', 'jpeg', 'pdf', 'xls'] });
                for (const file of files)
                    await (0, uploadImages_1.uploadImage)({ companiesId: user.companies_id, mandateCertificateId: orderCertificate.certificateId, file, description: 'AnexoMandado' });
            }
            if (orderCertificate.bookId === 21 && orderCertificate.certificateId) {
                const files = request.files('SecondcopyAttachments', { size: '8mb', extnames: ['jpg', 'png', 'jpeg', 'pdf'] });
                for (const file of files)
                    await (0, uploadImages_1.uploadImage)({ companiesId: user.companies_id, secondcopyCertificateId: orderCertificate.certificateId, file, description: 'Anexo2Via' });
            }
            if (orderCertificate.bookId === 25 && orderCertificate.certificateId) {
                const files = request.files('CommunicationAttachments', { size: '8mb', extnames: ['jpg', 'png', 'jpeg', 'pdf', 'xls'] });
                for (const file of files)
                    await (0, uploadImages_1.uploadImage)({ companiesId: user.companies_id, communicationCertificateId: orderCertificate.certificateId, file, description: 'AnexoComunicacao' });
            }
            await orderCertificate.load('book');
            if (orderCertificate.bookId === 2)
                await orderCertificate.load('marriedCertificate');
            if (orderCertificate.bookId === 3)
                await orderCertificate.load('bornCertificate');
            if (orderCertificate.bookId === 4)
                await orderCertificate.load('deathCertificate');
            if (orderCertificate.bookId === 21)
                await orderCertificate.load('secondcopyCertificate');
            if (orderCertificate.bookId === 24)
                await orderCertificate.load('mandateCertificate');
            if ([2, 3, 4, 21, 24, 25].includes(orderCertificate.bookId))
                await orderCertificate.load('averbations');
            if (orderCertificate.bookId === 25)
                await orderCertificate.load('communicationCertificate');
            const check = await SecondcopyCertificate_1.default.find(orderCertificate.certificateId);
            return orderCertificate;
        }
        catch (error) {
            if (['order_certificate_inactive', 'marriage_certificate_link_invalid', 'birth_certificate_link_invalid', 'death_certificate_link_invalid'].includes(error.code))
                throw error;
            if (String(error.message || '').startsWith('Averbações:'))
                return response.status(422).send({ message: error.message });
            if (String(error.message || '').startsWith('Mandado:'))
                return response.status(422).send({ message: error.message });
            if (String(error.message || '').startsWith('Comunicação:'))
                return response.status(422).send({ message: error.message });
            if (error.code === 'E_VALIDATION_FAILURE') {
                return response.status(422).send({ errors: error.messages.errors });
            }
            console.error('❌ ERRO UPDATE:', error);
            return response.internalServerError({
                message: 'Erro ao atualizar pedido de certidão',
                error: error.message,
            });
        }
    }
}
exports.default = OrderCertificatesController;
//# sourceMappingURL=OrderCertificatesController.js.map