import Server from '@ioc:Adonis/Core/Server'
console.log("Inicializando - Digi3web - V70")
Server.middleware.register([
  () => import('@ioc:Adonis/Core/BodyParser'),
])

Server.middleware.registerNamed({
  auth: () => import('App/Middleware/Auth'),
  order_certificate_access: () => import('App/Middleware/OrderCertificateAccess'),
  level_permission: () => import('App/Middleware/LevelPermission'),
  company_permission: () => import('App/Middleware/CompanyPermission'),
  typebook_permission: () => import('App/Middleware/TypebookPermission'),
  user_permission: () => import('App/Middleware/UserPermission'),
  bookrecord_permission: () => import('App/Middleware/BookRecordPermission'),
  indeximage_permission: () => import('App/Middleware/IndexImagePermission'),
  tokentoimages_permission: () => import('App/Middleware/TokenToImagesPermission'),
  finaccount_permission: () => import('App/Middleware/FinAccountPermission'),
  crm_permission: () => import('App/Middleware/CrmPermission'),
  service_menu_permission: () => import('App/Middleware/ServiceMenuPermission'),
  stampPermission: () => import('App/Middleware/StampPermission'),
  tributationPermission:() => import('App/Middleware/TributationPermission')
})
