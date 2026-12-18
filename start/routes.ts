import Route from '@ioc:Adonis/Core/Route'

Route.group(() => {
  Route.get('/', async () => {
    return { hello: 'Sistema de Gerenciamento de Imagens - v111 - UTILIZANDO DOCKERFILE' }
  })//.middleware('level_permission:1')

  Route.get('/me/announcements/:announcementKey', 'UsersController.announcementStatus').middleware('auth')
  Route.put('/me/announcements/:announcementKey/dismiss', 'UsersController.dismissAnnouncement').middleware('auth')

  //BOOK
  Route.get("/books", 'BooksController.index')//.middleware("level_permission:get")
  Route.post("/books", 'BooksController.store')//.middleware("level_permission:post")
  Route.patch("/books/:id", 'BooksController.update')//.middleware("level_permission:patch")
  Route.delete("/books/:id", 'BooksController.destroy')//.middleware("level_permission:destroy")

  //TYPEBOOK
  Route.get('/typebooks', 'TypebooksController.index')
  Route.get('/typebooks/:id', 'TypebooksController.show')//.middleware('typebook_permission:get')
  Route.get('/alltypebook', 'TypebooksController.allTypebook')//.middleware('typebook_permission:get')
  Route.post('/typebooks', 'TypebooksController.store')//.middleware('typebook_permission:post')
  Route.patch('/typebooks/:id', 'TypebooksController.update')//.middleware('typebook_permission:patch')
  Route.delete('/typebooks/:id', 'TypebooksController.destroy')//.middleware('typebook_permission:destroy')


  //COMPANIES
  // LGPD: cada ação valida permissão, habilitação e empresa no controller.
  Route.get('/workforce/:resource', 'WorkforceController.index')
  Route.post('/workforce/:resource', 'WorkforceController.store')
  Route.patch('/workforce/:resource/:id', 'WorkforceController.update')
  Route.get('/lgpd/settings', 'LgpdController.settings')
  Route.put('/lgpd/settings', 'LgpdController.saveSettings')
  Route.get('/lgpd/users', 'LgpdController.users')
  Route.get('/lgpd/employees', 'LgpdController.employees')
  Route.get('/lgpd/periods', 'LgpdPeriodsController.index')
  Route.post('/lgpd/periods', 'LgpdPeriodsController.open')
  Route.get('/lgpd/periods/:id/entries', 'LgpdPeriodsController.entries')
  Route.post('/lgpd/periods/:id/import-participants', 'LgpdPeriodsController.importParticipants')
  Route.post('/lgpd/periods/:id/copy-previous', 'LgpdPeriodsController.copyPrevious')
  Route.patch('/lgpd/entries/:id', 'LgpdPeriodsController.updateEntry')
  Route.post('/lgpd/entries/:id/review', 'LgpdPeriodsController.reviewEntry')
  Route.post('/lgpd/entries/:id/events', 'LgpdPeriodsController.addEvent')
  Route.delete('/lgpd/entries/:id/events/:eventId', 'LgpdPeriodsController.deleteEvent')
  Route.get('/lgpd/inventory/bootstrap', 'LgpdInventoryController.bootstrap')
  Route.get('/lgpd/inventory/activities', 'LgpdInventoryController.index')
  Route.post('/lgpd/inventory/activities', 'LgpdInventoryController.saveActivity')
  Route.patch('/lgpd/inventory/activities/:id', 'LgpdInventoryController.saveActivity')
  Route.get('/lgpd/inventory/records', 'LgpdInventoryController.records')
  Route.post('/lgpd/inventory/records', 'LgpdInventoryController.saveRecord')
  Route.patch('/lgpd/inventory/records/:id', 'LgpdInventoryController.saveRecord')
  Route.get('/lgpd/inventory/history/:entity/:id', 'LgpdInventoryController.history')
  Route.get('/lgpd/inventory/documents', 'LgpdInventoryController.documents')
  Route.post('/lgpd/inventory/documents', 'LgpdInventoryController.upload')
  Route.post('/lgpd/inventory/documents/:id/links', 'LgpdInventoryController.linkDocument')
  Route.get('/lgpd/inventory/documents/:id/download', 'LgpdInventoryController.download')
  Route.get('/lgpd/inventory/overview', 'LgpdInventoryController.overview')
  Route.get('/lgpd/inventory/export', 'LgpdInventoryController.export')
  Route.get('/lgpd/:resource', 'LgpdController.index')
  Route.post('/lgpd/:resource', 'LgpdController.store')
  Route.patch('/lgpd/:resource/:id', 'LgpdController.update')

  Route.get('/companies/current/issqn', 'CompaniesController.currentIssqn').middleware('service_menu_permission:50')
  Route.put('/companies/current/issqn', 'CompaniesController.updateCurrentIssqn').middleware('service_menu_permission:50')
  Route.get("/companies", 'CompaniesController.index')
  Route.get("/companies/:id", 'CompaniesController.show')
  Route.post("/companies", 'CompaniesController.store')//.middleware('company_permission:post')
  Route.patch("/companies/:id", 'CompaniesController.update')//.middleware('company_permission:patch')
  Route.get("/companies/:companyId/attachments", 'CompanyAttachmentsController.index')
  Route.post("/companies/:companyId/attachments", 'CompanyAttachmentsController.store')
  Route.get("/companies/:companyId/attachments/:id/download", 'CompanyAttachmentsController.download')
  Route.delete("/companies/:companyId/attachments/:id", 'CompanyAttachmentsController.destroy')

  // SALES CRM
  Route.get('/sales-stages', 'SalesOpportunitiesController.stages').middleware('crm_permission')
  Route.get('/sales-opportunities/users', 'SalesOpportunitiesController.users').middleware('crm_permission')
  Route.patch('/sales-stages/:id/active', 'SalesOpportunitiesController.updateStage').middleware('crm_permission')
  Route.get('/sales-opportunities/funnel', 'SalesOpportunitiesController.funnel').middleware('crm_permission')
  Route.get('/sales-opportunities/follow-ups', 'SalesOpportunitiesController.followUps').middleware('crm_permission')
  Route.get('/sales-opportunities', 'SalesOpportunitiesController.index').middleware('crm_permission')
  Route.get('/sales-opportunities/:id', 'SalesOpportunitiesController.show').middleware('crm_permission')
  Route.get('/sales-opportunities/:id/activities', 'SalesOpportunitiesController.activities').middleware('crm_permission')
  Route.post('/sales-opportunities/:id/activities', 'SalesOpportunitiesController.storeActivity').middleware('crm_permission')
  Route.post('/sales-opportunities/:id/email', 'SalesOpportunitiesController.sendEmail').middleware('crm_permission')
  Route.post('/sales-opportunities', 'SalesOpportunitiesController.store').middleware('crm_permission')
  Route.patch('/sales-opportunities/:id', 'SalesOpportunitiesController.update').middleware('crm_permission')
  Route.delete('/sales-opportunities/:id', 'SalesOpportunitiesController.destroy').middleware('crm_permission')

  //SPEDY COMPANIES
  Route.get('/spedy/companies/local/:companyId/integration', 'Spedy/CompaniesController.showIntegration')
  Route.put('/spedy/companies/local/:companyId/integration', 'Spedy/CompaniesController.saveIntegration')
  Route.post('/spedy/companies/local/:companyId/sync', 'Spedy/CompaniesController.syncIntegration')
  Route.get('/spedy/companies', 'Spedy/CompaniesController.list')
  Route.post('/spedy/companies', 'Spedy/CompaniesController.create')
  Route.get('/spedy/service-invoices/cities', 'Spedy/CompaniesController.serviceInvoiceCities')
  Route.get('/spedy/companies/:id', 'Spedy/CompaniesController.show')
  Route.put('/spedy/companies/:id', 'Spedy/CompaniesController.update')
  Route.delete('/spedy/companies/:id', 'Spedy/CompaniesController.destroy')
  Route.get('/spedy/companies/:id/settings', 'Spedy/CompaniesController.settings')
  Route.put('/spedy/companies/:id/settings', 'Spedy/CompaniesController.updateSettings')
  Route.get('/spedy/companies/:id/certificates', 'Spedy/CompaniesController.certificates')
  Route.post('/spedy/companies/:id/certificates', 'Spedy/CompaniesController.uploadCertificate')
  Route.get('/spedy/service-invoices/receivers', 'Spedy/ServiceInvoicesController.receivers')
  Route.get('/spedy/service-invoices/defaults', 'Spedy/ServiceInvoicesController.defaults')
  Route.put('/spedy/service-invoices/defaults', 'Spedy/ServiceInvoicesController.saveDefaults')
  Route.get('/spedy/service-invoices', 'Spedy/ServiceInvoicesController.index')
  Route.post('/spedy/service-invoices', 'Spedy/ServiceInvoicesController.store')
  Route.post('/spedy/service-invoices/exports', 'Spedy/ServiceInvoicesController.createExport')
  Route.get('/spedy/service-invoices/exports/:jobId', 'Spedy/ServiceInvoicesController.exportStatus')
  Route.get('/spedy/service-invoices/exports/:jobId/download', 'Spedy/ServiceInvoicesController.downloadExport')
  Route.get('/spedy/service-invoices/:id/xml', 'Spedy/ServiceInvoicesController.xml')
  Route.get('/spedy/service-invoices/:id/pdf', 'Spedy/ServiceInvoicesController.pdf')
  Route.get('/spedy/service-invoices/:id', 'Spedy/ServiceInvoicesController.show')
  Route.post('/spedy/service-invoices/:id/cancel', 'Spedy/ServiceInvoicesController.cancel')
  Route.post('/spedy/service-invoices/:id/issue', 'Spedy/ServiceInvoicesController.issue')
  Route.post('/spedy/service-invoices/:id/sync', 'Spedy/ServiceInvoicesController.sync')

  //SITUATIONS
  Route.get("/situations", 'SituationsController.index')

  //USERS
  Route.get("/users", "UsersController.index").middleware('user_permission:get')
  Route.get("/users/:id", "UsersController.show").middleware('user_permission:get')
  Route.get("/accessimage/:id", "UsersController.accessImage")
  Route.post("/users", "UsersController.store").middleware('user_permission:post')
  Route.patch("/users/:id", "UsersController.update").middleware('user_permission:patch')
  Route.post("/closeaccesimage/:id", "UsersController.closeAccesImage")//.middleware('user_permission:patch')

  //SUPPORT TICKETS
  Route.get("/support-tickets", "SupportTicketsController.index")
  Route.get("/support-tickets/settings", "SupportTicketsController.settings")
  Route.patch("/support-tickets/settings", "SupportTicketsController.settings")
  Route.post("/support-tickets", "SupportTicketsController.store")
  Route.patch("/support-tickets/:id", "SupportTicketsController.update")

  //USERGROUPS
  Route.resource('/usergroups', "UsergroupsController").apiOnly()

  //GROUPXPERMISSIONS
  Route.resource("/groupxpermissions", "GroupxpermissionsController").apiOnly()
  Route.get("/permissiongroupxusergroup/:usergroup_id", "GroupxpermissionsController.PermissiongroupXUsergroup")

  //BOOKRECORDS
  Route.get("/typebooks/:typebooks_id/bookrecords", 'BookrecordsController.index').middleware('bookrecord_permission:get')
  Route.get("/typebooks/:typebooks_id/bookrecords/field-availability", 'BookrecordsController.fieldAvailability').middleware('bookrecord_permission:get')
  Route.get('/typebooks/:typebooks_id/bookrecords/resolve-document-by-protocol', 'BookrecordsController.resolveDocumentByProtocol').middleware('bookrecord_permission:get')
  Route.get("/typebooks/:typebooks_id/bookrecords/:id", 'BookrecordsController.show').middleware('bookrecord_permission:get')
  Route.get("/bookrecords/booksummary/:typebooks_id", 'BookrecordsController.bookSummary').middleware('bookrecord_permission:get')
  Route.post("/typebooks/:typebooks_id/bookrecords", 'BookrecordsController.store').middleware('bookrecord_permission:post')
  Route.patch("/typebooks/:typebooks_id/bookrecords/:id", 'BookrecordsController.update').middleware('bookrecord_permission:patch')
  Route.delete("/typebooks/:typebooks_id/bookrecords/:id", 'BookrecordsController.destroy').middleware('bookrecord_permission:destroy')
  Route.post("typebooks/:typebooks_id/bookrecords/generateorupdatebookrecords", 'BookrecordsController.generateOrUpdateBookrecords').middleware('bookrecord_permission:generateOrUpdateBookrecords')
  Route.post("typebooks/:typebooks_id/bookrecords/generateorupdatebookrecords2", 'BookrecordsController.generateOrUpdateBookrecords2').middleware('bookrecord_permission:generateOrUpdateBookrecords')
  Route.patch("bookrecords/createorupdatebookrecords", 'BookrecordsController.createorupdatebookrecords').middleware('bookrecord_permission:createorupdatebookrecords')
  Route.post("bookrecords/destroymanybookrecords", 'BookrecordsController.destroyManyBookRecords').middleware('bookrecord_permission:destroyManyBookRecords')
  Route.post('/typebooks/:typebooks_id/indeximagesinitial', 'BookrecordsController.indeximagesinitial').middleware('bookrecord_permission:get')
  Route.get('/updatedfiles', 'BookrecordsController.updatedFiles').middleware('bookrecord_permission:get')
  Route.get('/auditlogs', 'AuditLogsController.index').middleware('auth')
  Route.post('/internal/backup-runs/events', 'BackupRunsController.event')
  Route.get('/backup-runs/database/latest', 'BackupRunsController.latestDatabase').middleware('auth')
  Route.get('/backup-runs/rclone/latest', 'BackupRunsController.latestRclone').middleware('auth')
  Route.get('/acervo-backups/snapshots', 'AcervoBackupsController.snapshots').middleware('auth')
  Route.post('/acervo-backups/backup', 'AcervoBackupsController.backup').middleware('auth')
  Route.post('/acervo-backups/restore/dry-run', 'AcervoBackupsController.dryRun').middleware('auth')
  Route.post('/acervo-backups/restore', 'AcervoBackupsController.apply').middleware('auth')
  Route.get('/imageuploadjobs', 'ImageUploadJobsController.index').middleware('auth')
  Route.get('/drive-duplicate-folders', 'DriveDuplicateFoldersController.index').middleware('auth')
  Route.post('/drive-duplicate-folders/refresh', 'DriveDuplicateFoldersController.refresh').middleware('auth')
  Route.post('/drive-duplicate-folders/cancel', 'DriveDuplicateFoldersController.cancel').middleware('auth')
  Route.post("typebooks/:typebooks_id/bookrecords/generateorupdatebookrecordsdocument", 'BookrecordsController.generateOrUpdateBookrecordsDocument').middleware('bookrecord_permission:generateOrUpdateBookrecords')

  Route.post('/typebooks/:typebooks_id/fullreprocessing', 'BookrecordsController.fullReprocessing').middleware('bookrecord_permission:get')
  Route.post('/typebooks/:typebooks_id/visionocrindeximages', 'BookrecordsController.visionOcrIndeximages').middleware('bookrecord_permission:get')
  Route.get('/typebooks/:typebooks_id/ocrconferences', 'OcrConferencesController.index').middleware('auth')
  Route.post('/typebooks/:typebooks_id/ocrconferences/sequence-diagnostic', 'OcrConferencesController.sequenceDiagnostic').middleware('auth')
  Route.post('/typebooks/:typebooks_id/ocrconferences/sequence-diagnostic/apply-pattern', 'OcrConferencesController.applySequenceSidePattern').middleware('auth')
  Route.patch('/typebooks/:typebooks_id/ocrconferences/sequence-diagnostic/apply-detected-sides', 'OcrConferencesController.applyDetectedSequenceSides').middleware('auth')
  Route.get('/typebooks/:typebooks_id/side-training', 'SideTrainingController.index').middleware('auth')
  Route.get('/typebooks/:typebooks_id/side-training/availability', 'SideTrainingController.bookAvailability').middleware('auth')
  Route.get('/typebooks/:typebooks_id/side-training/models', 'SideTrainingController.modelStatus').middleware('auth')
  Route.patch('/typebooks/:typebooks_id/side-training/models/:model_id/validation-accuracy', 'SideTrainingController.updateValidationAccuracyThreshold').middleware('auth')
  Route.get('/typebooks/:typebooks_id/side-training/divergences', 'SideTrainingController.bookDivergences').middleware('auth')
  Route.get('/typebooks/:typebooks_id/book-sheet-conferences', 'BookSheetConferencesController.index').middleware('auth')
  Route.post('/typebooks/:typebooks_id/book-sheet-conferences/advance', 'BookSheetConferencesController.advance').middleware('auth')
  Route.patch('/typebooks/:typebooks_id/book-sheet-conferences/ignore', 'BookSheetConferencesController.ignore').middleware('auth')
  Route.get('/typebooks/:typebooks_id/side-training/base-models', 'SideTrainingController.baseModels').middleware('auth')
  Route.get('/side-training/admin/base-models', 'SideTrainingController.adminBaseModels').middleware('auth')
  Route.delete('/side-training/admin/base-models/:model_id', 'SideTrainingController.adminDeleteBase').middleware('auth')
  Route.delete('/typebooks/:typebooks_id/side-training/base-models', 'SideTrainingController.resetBases').middleware('auth')
  Route.patch('/typebooks/:typebooks_id/side-training/base-models/:model_id', 'SideTrainingController.archiveBase').middleware('auth')
  Route.delete('/typebooks/:typebooks_id/side-training/base-models/:model_id', 'SideTrainingController.deleteBase').middleware('auth')
  Route.post('/typebooks/:typebooks_id/side-training/inherit', 'SideTrainingController.inheritModel').middleware('auth')
  Route.post('/typebooks/:typebooks_id/side-training/train', 'SideTrainingController.trainModel').middleware('auth')
  Route.post('/typebooks/:typebooks_id/side-training/activate', 'SideTrainingController.activateModel').middleware('auth')
  Route.post('/typebooks/:typebooks_id/side-training/sample', 'SideTrainingController.createSample').middleware('auth')
  Route.patch('/typebooks/:typebooks_id/side-training/labels/:id', 'SideTrainingController.updateLabel').middleware('auth')
  Route.post('/typebooks/:typebooks_id/side-training/labels/:id/evaluate-visual', 'SideTrainingController.evaluateVisual').middleware('auth')
  Route.get('/typebooks/:typebooks_id/ocrconferences/entities', 'OcrConferencesController.entities').middleware('auth')
  Route.post('/typebooks/:typebooks_id/ocrconferences/process', 'OcrConferencesController.process').middleware('auth')
  Route.post('/typebooks/:typebooks_id/ocrconferences/process/cancel', 'OcrConferencesController.cancelProcess').middleware('auth')
  Route.patch('/typebooks/:typebooks_id/ocrconferences/apply-sheets', 'OcrConferencesController.bulkApplySheets').middleware('auth')
  Route.patch('/typebooks/:typebooks_id/ocrconferences/apply-sides', 'OcrConferencesController.bulkApplySides').middleware('auth')
  Route.patch('/typebooks/:typebooks_id/ocrconferences/bookrecords/:bookrecord_id/sheet', 'OcrConferencesController.updateSheet').middleware('auth')
  Route.patch('/typebooks/:typebooks_id/ocrconferences/bookrecords/:bookrecord_id/side', 'OcrConferencesController.updateSide').middleware('auth')
  Route.patch('/typebooks/:typebooks_id/ocrconferences/bookrecords/:bookrecord_id/marker', 'OcrConferencesController.updateRowMarker').middleware('auth')
  Route.patch('/ocrconferences/:id/apply', 'OcrConferencesController.apply').middleware('auth')
  Route.patch('/ocrconferences/:id/marker', 'OcrConferencesController.updateMarker').middleware('auth')


  Route.get("/fastfind", 'BookrecordsController.fastFind').middleware('bookrecord_permission:fastfind')

  Route.get("/fastfinddocuments", 'BookrecordsController.fastFindDocuments').middleware('bookrecord_permission:fastfind')
  Route.get("/maxbookrecord", 'BookrecordsController.maxBookRecord').middleware('bookrecord_permission:maxbookrecord')
  Route.post("/imagesforitem", 'BookrecordsController.imagesForItem').middleware('bookrecord_permission:get')
  Route.get("/sheetwithside/:typebooks_id/:book", 'BookrecordsController.sheetWithSide').middleware('bookrecord_permission:get')

  //DOCUMENTS
  Route.get("/typebooks/:typebooks_id/documents", 'DocumentsController.index')
  Route.post("/typebooks/:typebooks_id/documents", 'DocumentsController.store')
  Route.patch("/typebooks/:typebooks_id/documents/:id", 'DocumentsController.update')

  //DOCUMENT_CONFIG
  Route.resource("documentconfig", "DocumentconfigsController")

  //DOCUMENT TYPES
  Route.resource("documenttypes", "DocumentTypesController").apiOnly()

  //DOCUMENTTYPEBOOK
  Route.resource("documenttypebooks", "DocumentTypeBooksController").apiOnly()

  //EMOLUMENTS
  Route.get('/emoluments', 'EmolumentsController.index')
  Route.get('/emoluments/:id', 'EmolumentsController.show')
  Route.post('/emoluments', 'EmolumentsController.store').middleware('service_menu_permission:50')
  Route.put('/emoluments/:id', 'EmolumentsController.update').middleware('service_menu_permission:50')
  Route.patch('/emoluments/:id', 'EmolumentsController.update').middleware('service_menu_permission:50')
  Route.delete('/emoluments/:id', 'EmolumentsController.destroy').middleware('service_menu_permission:50')


  //INDEXIMAGES
  //Route.resource("/indeximages", "IndeximagesController").apiOnly()
  Route.get("/indeximages", "IndeximagesController.index")
  Route.get("/indeximages/:id", "IndeximagesController.show")
  Route.delete("/indeximages/:typebooks_id/:bookrecords_id/:file_name", "IndeximagesController.destroy")
  Route.post('/typebooks/:typebooks_id/bookrecords/indeximages/uploads/validate', 'IndeximagesController.validateUploads').as('uploads.validate')
  Route.post('/typebooks/:typebooks_id/bookrecords/indeximages/uploads', 'IndeximagesController.uploads').as('uploads')//.middleware('indeximage_permission:uploads')
  Route.post('/indeximages/download/:id', 'IndeximagesController.download').as('download')//.middleware('indeximage_permission:download')
  Route.post('/typebooks/:typebooks_id/indeximages/uploadcapture', 'IndeximagesController.uploadCapture')//.middleware('indeximage_permission:uploadCapture')
  Route.get("/countprocessing/:typebooks_id", "IndeximagesController.countProcessing")

  //AUTHENTICATION
  Route.post("/login", "AuthenticationController.login")//.middleware('authentication_permission:free_time')
  Route.get("/digi3capture/access", "AuthenticationController.verifyDigi3CaptureAccess").middleware('auth')
  Route.post("/digi3capture/access", "AuthenticationController.verifyDigi3CaptureAccess").middleware('auth')
  Route.post("/login/webauthn", "AuthenticationController.verifyWebauthnLogin")
  Route.post("/logout", "AuthenticationController.logout")
  Route.post("/authorizeaccessimages", "AuthenticationController.authorizeAccessImages")//.middleware('user_permission:authorizeAccessImages')

  //USER PASSWORD
  Route.post("/resetpassword", "UserPasswordsController.resetPassword")
  Route.post("/updatepassword", "UserPasswordsController.updatePassword")

  //TOKEN
  Route.get("/tokens", "TokensController.index")
  Route.get("/tokens/:id/test", "TokensController.test")
  Route.get("/tokens/:id/revoke-preview", "TokensController.revokePreview")
  Route.post("/tokens/:id/revoke", "TokensController.revoke")
  Route.patch("/tokens/:id/status", "TokensController.updateStatus")
  Route.post("/tokens/oauth/start", "TokensController.startOAuth")
  Route.get("/tokens/oauth/callback", "TokensController.oauthCallback")
  Route.post("/token", "TokensController.store")

  //EVENTTYPES
  Route.resource("eventtypes", "EventtypesController").apiOnly()

  //EMPLOYEEVERIFICATION
  Route.get('/employeeverifications', 'EmployeeVerificationsController.index')
  Route.get('/employeeverifications/:id', 'EmployeeVerificationsController.show')
  Route.post('/employeeverifications', 'EmployeeVerificationsController.store').middleware('service_menu_permission:52')
  Route.put('/employeeverifications/:id', 'EmployeeVerificationsController.update').middleware('service_menu_permission:52')
  Route.patch('/employeeverifications/:id', 'EmployeeVerificationsController.update').middleware('service_menu_permission:52')
  Route.delete('/employeeverifications/:id', 'EmployeeVerificationsController.destroy').middleware('service_menu_permission:52')

  //EMPLOYEE VERIFICATION X RECEIPTS
  Route.resource("employeeverificationxreceipts", "EmployeeVerificationXReceiptsController").apiOnly()

  //EMPLOYEE VERIFICATION X CERTIFICATES
  Route.resource("employeeverificationxcertificates", "EmployeeVerificationXCertificatesController").apiOnly()

  //EVENTS
  Route.resource("events", "EventsController").apiOnly()

  //TOKENTOIMAGES
  Route.post("/tokentoimages", "TokenToImagesController.store")//.middleware('tokentoimages_permission:post')
  Route.post("/verifytokentoimages", "TokenToImagesController.verifyTokenToImages")
  Route.post("/tokentoimages/access-status", "TokenToImagesController.accessStatus")

  //READFILES
  Route.post("/readfile", "ReadFilesController.readFile")

  //MAIL MANANGER
  Route.post("/sendmailcontactwebsite", "MailmanangersController.sendMailContactWebsite")

  //FIN_EMP
  Route.resource("/finemps", "FinEmpsController").apiOnly()

  //FIN_CLASSES
  Route.resource("/finclasses", "FinClassesController").apiOnly()

  //FIN_ACCOUNTS
  Route.resource("/finaccounts", "FinAccountsController").apiOnly()
    .middleware({
      index: ['finaccount_permission:get'],
      show: ['finaccount_permission:show'],
      store: ['finaccount_permission:create'],
      update: ['finaccount_permission:update']
    })
  Route.post("/finaccounts/createmany", "FinAccountsController.createMany")
  Route.post("/finaccounts/replicate", "FinAccountsController.replicate")


  //FIN_IMAGES
  Route.resource("/finimages", "FinImagesController").apiOnly()
  Route.post('/finimages/downloadfinimage', 'FinImagesController.downloadfinimage').as('downloadfinimage')//.middleware('indeximage_permission:download')

  //FIN_PAYMENT_METHODS
  Route.resource("/finpaymentmethods", 'FinPaymentMethodsController').apiOnly()

  //ENTITIES
  Route.get("/finentities/document-emails/history", 'FinEntitiesController.documentEmailHistory')
  Route.post("/finentities/document-emails/send", 'FinEntitiesController.sendDocumentEmails')
  Route.resource("/finentities", 'FinEntitiesController').apiOnly()

  // STATUS
  Route.resource("/statuses", 'StatusesController').apiOnly()

  // STAMP
  //Route.resource("/stamps", 'StampsController').apiOnly()
  //Route.get('/stamps/next', 'StampsController.next')
  Route.get('/stamps/sequence/:quantity', 'StampsController.sequence')
  Route.get('/stamps', 'StampsController.index')//.middleware('stampPermission:index')
  Route.get('/stamps/:id', 'StampsController.show')//.middleware('stampPermission:show')

  Route.post('/stamps', 'StampsController.store').middleware('stampPermission:create')
  Route.put('/stamps/:id', 'StampsController.update').middleware('stampPermission:update')
  Route.patch('/stamps/:id', 'StampsController.update').middleware('stampPermission:update')
  Route.delete('/stamps/:id', 'StampsController.destroy').middleware('stampPermission:delete')
  //***************************************************************************** */

  //PEOPLE
  Route.resource('/people', 'PeopleController').apiOnly()

  //MARRIED CERTIFICATES
  Route.resource('/married-certificates', 'MarriedCertificatesController')
    .apiOnly()
  //.middleware('*', ['auth'])

  //ORDER CERTIFICATES
  Route.post('/order-certificates/birth/document-extract', 'BirthDocumentExtractionsController.store').middleware('order_certificate_access')
  Route.post('/order-certificates/death/document-extract', 'BirthDocumentExtractionsController.storeDeath').middleware('order_certificate_access')
  Route.post('/order-certificates/marriage/document-extract', 'MarriageDocumentExtractionsController.store').middleware('order_certificate_access')
  Route.get('/order-certificates/public/marriage-link', 'PublicOrderCertificatesController.manageMarriageLink').middleware('auth')
  Route.patch('/order-certificates/public/marriage-link', 'PublicOrderCertificatesController.toggleMarriageLink').middleware('auth')
  Route.get('/order-certificates/public/:type/link', 'PublicOrderCertificatesController.manageVitalLink').middleware('auth')
  Route.patch('/order-certificates/public/:type/link', 'PublicOrderCertificatesController.toggleVitalLink').middleware('auth')
  Route.post('/order-certificates/birth-mobile-captures', 'BirthMobileCapturesController.create').middleware('order_certificate_access')
  Route.get('/order-certificates/birth-mobile-captures/:id', 'BirthMobileCapturesController.index').middleware('order_certificate_access')
  Route.get('/order-certificates/birth-mobile-captures/:id/files/:fileId', 'BirthMobileCapturesController.download').middleware('order_certificate_access')
  Route.delete('/order-certificates/birth-mobile-captures/:id/files/:fileId', 'BirthMobileCapturesController.deleteFile').middleware('order_certificate_access')
  Route.delete('/order-certificates/birth-mobile-captures/:id', 'BirthMobileCapturesController.destroy').middleware('order_certificate_access')
  Route.get('/public/birth-mobile-captures', 'BirthMobileCapturesController.showPublic')
  Route.post('/public/birth-mobile-captures/files', 'BirthMobileCapturesController.uploadPublic')
  Route.delete('/public/birth-mobile-captures/files', 'BirthMobileCapturesController.resetPublicFile')
  Route.get('/public/order-certificates/marriage/:token', 'PublicOrderCertificatesController.showMarriage')
  Route.post('/public/order-certificates/marriage/:token/visionocr', 'PublicOrderCertificatesController.visionOcrMarriageDocument')
  Route.post('/public/order-certificates/marriage/:token', 'PublicOrderCertificatesController.storeMarriage')
  Route.get('/public/order-certificates/:type/:token', 'PublicOrderCertificatesController.showVital')
  Route.post('/public/order-certificates/:type/:token/visionocr', 'PublicOrderCertificatesController.visionOcrVitalDocument')
  Route.post('/public/order-certificates/:type/:token', 'PublicOrderCertificatesController.storeVital')
  Route.get('/order-certificates/:id/document-images', 'OrderCertificatesController.documentImages').middleware('order_certificate_access')
  Route.post('/order-certificates/:id/inactivate', 'OrderCertificatesController.inactivate').middleware('order_certificate_access')
  Route.get('/order-certificates/reports/averbation-labels', 'OrderCertificatesController.averbationLabelsReport')
  Route.resource('/order-certificates', 'OrderCertificatesController').apiOnly()
    .middleware({
      show: ['order_certificate_access'],
      store: ['order_certificate_access'],
      update: ['order_certificate_access'],
    })


  //IMAGE CERTIFICATES
  Route.get('/imagecertificates/married/:marriedCertificateId', 'ImageCertificatesController.index').middleware('auth')
  Route.get('/imagecertificates/born/:bornCertificateId', 'ImageCertificatesController.index').middleware('auth')
  Route.get('/imagecertificates/death/:deathCertificateId', 'ImageCertificatesController.index').middleware('auth')
  Route.get('/imagecertificates/mandate/:mandateCertificateId', 'ImageCertificatesController.index').middleware('auth')
  Route.get('/imagecertificates/secondcopy/:secondcopyCertificateId', 'ImageCertificatesController.index').middleware('auth')
  Route.get('/imagecertificates/communication/:communicationCertificateId', 'ImageCertificatesController.index').middleware('auth')
  Route.get('/imagecertificates/:id/open', 'ImageCertificatesController.show').middleware('auth')
  Route.post('/imagecertificates/:id/visionocr', 'ImageCertificatesController.visionOcr').middleware('auth')
  Route.post('/imagecertificates/uploads', 'ImageCertificatesController.store').middleware('order_certificate_access')

  //SERVICES
  Route.get('/services', 'ServicesController.index')
  Route.get('/services/:id', 'ServicesController.show')
  Route.post('/services', 'ServicesController.store').middleware('service_menu_permission:51')
  Route.put('/services/:id', 'ServicesController.update').middleware('service_menu_permission:51')
  Route.patch('/services/:id', 'ServicesController.update').middleware('service_menu_permission:51')
  Route.delete('/services/:id', 'ServicesController.destroy').middleware('service_menu_permission:51')
  Route.put('/services/:id/emoluments', 'ServicesController.syncEmoluments').middleware('service_menu_permission:51')

  //RECEIPTS
  Route.get('/receipt-payments', 'ReceiptPaymentsController.index')
  Route.get('/receipt-cash-entries', 'ReceiptPaymentsController.cash')
  Route.post('/receipt-payments/:id/settle', 'ReceiptPaymentsController.settle')
  Route.post('/receipts/:id/finalize-free', 'ReceiptPaymentsController.finalizeFree')
  Route.post('/receipts/:id/payments', 'ReceiptPaymentsController.store')
  Route.post('/receipts/:id/cancel-payments', 'ReceiptsController.cancelPayments')
  Route.post('/receipts/:id/seal', 'ReceiptsController.seal')
  Route.get('/receipts/reports/emoluments-analytic', 'ReceiptsController.emolumentsAnalyticReport')
  Route.get('/receipts/reports/emoluments-synthetic', 'ReceiptsController.emolumentsSyntheticReport')
  Route.get('/receipts/reports/stamps-usage', 'ReceiptsController.stampsUsageReport')
  Route.get('/receipts/reports/print', 'ReceiptsController.printReport')
  Route.resource('/receipts', 'ReceiptsController').apiOnly()


  //TRIBUTATION
  //Route.resource('tributations', 'TributationsController').apiOnly()
  Route.get('/tributations', 'TributationsController.index').middleware('tributationPermission:index')
  Route.get('/tributations/:id', 'TributationsController.show').middleware('tributationPermission:show')

  Route.post('/tributations', 'TributationsController.store').middleware('tributationPermission:create')
  Route.put('/tributations/:id', 'TributationsController.update').middleware('tributationPermission:update')
  Route.patch('/tributations/:id', 'TributationsController.update').middleware('tributationPermission:update')
  Route.delete('/tributations/:id', 'TributationsController.destroy').middleware('tributationPermission:delete')

  // DESCRIÇÕES DE AVERBAÇÕES
  Route.get('/averbation-descriptions', 'AverbationDescriptionsController.index')
  Route.post('/averbation-descriptions', 'AverbationDescriptionsController.store')
  Route.patch('/averbation-descriptions/:id', 'AverbationDescriptionsController.update')

  // MUNICÍPIOS
  Route.get('/municipalities', 'MunicipalitiesController.index')


  //TOKENS_DEVICES
  Route.get('/tokens-devices/authorized', 'TokensDevicesController.authorizedDevices').middleware('auth')
  Route.patch('/tokens-devices/:id/deactivate', 'TokensDevicesController.deactivateDevice').middleware('auth')
  Route.post('/tokens-devices/generate', 'TokensDevicesController.generate').middleware('auth')
  Route.post('/tokens-devices/webauthn/register-options', 'TokensDevicesController.registrationOptions')
  Route.post('/tokens-devices/webauthn/register-verify', 'TokensDevicesController.verifyRegistration')
  Route.post('/tokens-devices/validate', 'TokensDevicesController.validateToken')
  Route.post('/tokens-devices/register-device', 'TokensDevicesController.registerDevice')
  Route.post('/tokens-devices/check-device', 'TokensDevicesController.checkDevice')


  //****************************************************************************************************************** */


  //CONFIG
  //Route.post("/config", "ConfigsController.storeEncryption")

  //rota de teste
  Route.get('dashboard', async ({ auth }) => {
    await auth.use('api').authenticate()
    return auth.use('api').user!
  })
}).prefix('/api')//.middleware(['auth'])
