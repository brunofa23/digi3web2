"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const BadRequestException_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Exceptions/BadRequestException"));
const Groupxpermission_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Groupxpermission"));
const Database_1 = __importDefault(global[Symbol.for('ioc.use')]("Adonis/Lucid/Database"));
const Validator_1 = global[Symbol.for('ioc.use')]("Adonis/Core/Validator");
class GroupxpermissionsController {
    ensureDigi3Superuser(authenticate) {
        if (!authenticate.superuser || Number(authenticate.companies_id) !== 1) {
            throw new BadRequestException_1.default('Acesso permitido somente ao superusuário da empresa Digi3', 403, 'group_permission_admin_forbidden');
        }
    }
    async index({ auth, response }) {
        const authenticate = await auth.use('api').authenticate();
        this.ensureDigi3Superuser(authenticate);
        try {
            const data = await Groupxpermission_1.default.query();
            return response.status(200).send(data);
        }
        catch (error) {
            throw new BadRequestException_1.default('Bad Request', 401, error);
        }
    }
    async update({ auth, params, request, response }) {
        const authenticate = await auth.use('api').authenticate();
        this.ensureDigi3Superuser(authenticate);
        try {
            const updateSchema = Validator_1.schema.create({
                permissions: Validator_1.schema.array().members(Validator_1.schema.number([Validator_1.rules.exists({ table: 'permissiongroups', column: 'id' })])),
            });
            const { permissions } = await request.validate({ schema: updateSchema });
            const result = await Database_1.default.transaction(async (trx) => {
                const usergroup = await trx.from('usergroups').where('id', params.id).first();
                if (!usergroup)
                    throw new Error('Grupo não encontrado');
                const companies = await trx.from('companies').select('id');
                const targetCompanies = usergroup.companies_id
                    ? companies.filter(company => Number(company.id) === Number(usergroup.companies_id))
                    : companies;
                await trx
                    .from('groupxpermissions')
                    .where('usergroup_id', params.id)
                    .delete();
                if (permissions.length === 0)
                    return [];
                const permissionRows = targetCompanies.flatMap((company) => permissions.map((permissiongroup_id) => ({
                    usergroup_id: params.id,
                    permissiongroup_id,
                    companies_id: company.id,
                })));
                await trx.table('groupxpermissions').insert(permissionRows);
                return permissionRows;
            });
            return response.status(201).send(result);
        }
        catch (error) {
            throw new BadRequestException_1.default('Bad Request', 401, error);
        }
    }
    async PermissiongroupXUsergroup({ auth, params, response }) {
        const authenticate = await auth.use('api').authenticate();
        this.ensureDigi3Superuser(authenticate);
        try {
            const data = await Database_1.default
                .from('permissiongroups as p')
                .leftJoin('groupxpermissions as gp', function () {
                this
                    .on('p.id', '=', 'gp.permissiongroup_id')
                    .andOnVal('gp.usergroup_id', '=', params.usergroup_id);
            })
                .select('p.id', 'p.name as permissiongroups', Database_1.default.raw('CASE WHEN gp.usergroup_id IS NOT NULL THEN true ELSE false END AS have_permission'))
                .distinct()
                .orderBy('p.id');
            return response.status(200).send(data);
        }
        catch (error) {
            throw new BadRequestException_1.default('Bad Request', 401, error);
        }
    }
}
exports.default = GroupxpermissionsController;
//# sourceMappingURL=GroupxpermissionsController.js.map