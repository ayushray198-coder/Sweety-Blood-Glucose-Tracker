# Backend modules

Add each domain under this directory. Keep its HTTP controller, service, and
repository together inside the module. Controllers handle request and response
details, services hold application logic, and repositories own database access.
Register module routers from `src/routes/index.js`.
