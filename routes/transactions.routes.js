const router=require('express').Router()
const c=require('../controllers/transactions.controller')
const loadItem=require('../middlewares/load-item')
const validate=require('../middlewares/validate')
const {schema,query}=require('../services/transactions.service')
const submit=[c.prepare,validate(schema),c.save]
router.get('/',validate(query,'query'),c.list)
router.get('/new',c.prepare,c.form)
router.post('/',...submit)
router.get('/:id',loadItem,c.show)
router.get('/:id/edit',loadItem,c.prepare,c.form)
router.post('/:id',loadItem,...submit)
router.post('/:id/delete',loadItem,c.remove)
module.exports=router
