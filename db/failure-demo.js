// Isolated instance for the Postman upstream failure test.
process.env.PORT='3103'
process.env.EXCHANGE_BASE_URL='http://127.0.0.1:1/unavailable'
require('../server')
