"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const luxon_1 = require("luxon");
const crypto_1 = __importDefault(require("crypto"));
const Tokentoimage_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Tokentoimage"));
class OrderCertificateAccess {
    async handle({ auth, request, response }, next) {
        const user = await auth.use('api').authenticate();
        const rawAccess = user.access_image;
        const accessUntil = luxon_1.DateTime.isDateTime(rawAccess)
            ? rawAccess
            : rawAccess instanceof Date
                ? luxon_1.DateTime.fromJSDate(rawAccess)
                : luxon_1.DateTime.fromSQL(String(rawAccess));
        const access = accessUntil.isValid ? accessUntil : luxon_1.DateTime.fromISO(String(rawAccess));
        if (!access.isValid || access < luxon_1.DateTime.now()) {
            return response.forbidden({
                code: 'order_certificate_access_expired',
                message: 'Libere o cadeado para acessar as ações protegidas dos formulários.',
            });
        }
        const cookie = request.plainCookie('digi3_image_device_token', null, true);
        const device = cookie
            ? await Tokentoimage_1.default.query()
                .where('companies_id', user.companies_id)
                .andWhere('token', crypto_1.default.createHash('sha256').update(cookie).digest('hex'))
                .first()
            : null;
        if (!device?.expires_at || device.expires_at < luxon_1.DateTime.now()) {
            return response.forbidden({
                code: 'order_certificate_device_required',
                message: 'Confirme este dispositivo para acessar as ações protegidas dos formulários.',
            });
        }
        await next();
    }
}
exports.default = OrderCertificateAccess;
//# sourceMappingURL=OrderCertificateAccess.js.map