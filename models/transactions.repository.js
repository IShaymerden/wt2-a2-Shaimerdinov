const {pool,transaction}=require('../db/pool')
const accounts=require('./accounts.repository')
const categories=require('./categories.repository')
const columns=`t.id,t.amount::float8 AS amount,t.type,c.name AS category,
 t.date::text AS date,t.currency,t.note,a.name AS account,t.reference,
 t.amount_kzt::text AS "amountKzt",t.created_at AS "createdAt",t.updated_at AS "updatedAt"`
const joins=`FROM transactions t JOIN accounts a ON a.id=t.account_id
 JOIN categories c ON c.id=t.category_id`
const sortable=new Map([['date','t.date'],['amount','t.amount'],['category','c.name'],['createdAt','t.created_at']])
async function list({q,type,sort,order,page,limit}){
 const column=sortable.get(sort)||'t.date'
 const direction=order==='asc'?'ASC':'DESC'
 const pattern='%'+q.replace(/[\\%_]/g,'\\$&')+'%'
 const where=`WHERE ($2='' OR t.type=$2) AND (t.note ILIKE $1 OR c.name ILIKE $1
 OR t.type ILIKE $1 OR t.currency ILIKE $1 OR t.date::text ILIKE $1 OR a.name ILIKE $1)`
 const result=await pool.query(`WITH matches AS (
 SELECT ${columns},row_number() OVER (ORDER BY ${column} ${direction},t.id) AS position
 ${joins} ${where})
 SELECT count(*)::int AS total,coalesce(json_agg(to_jsonb(m)-'position' ORDER BY position)
 FILTER (WHERE position>$3 AND position<=$4),'[]') AS rows FROM matches m`,
 [pattern,type,(page-1)*limit,page*limit])
 return result.rows[0]
}
async function find(id,db=pool){
 return (await db.query(`SELECT ${columns},
 json_build_object('id',a.id,'name',a.name,'balanceKzt',a.balance_kzt::text) AS "accountDetails",
 json_build_object('id',c.id,'name',c.name,'kind',c.kind) AS "categoryDetails",
 COALESCE(json_agg(json_build_object('id',r.id,'reference',r.reference,'createdAt',r.created_at)
 ORDER BY r.created_at) FILTER (WHERE r.id IS NOT NULL),'[]') AS receipts
 ${joins} LEFT JOIN receipts r ON r.transaction_id=t.id
 WHERE t.id=$1 GROUP BY t.id,a.id,c.id`,[id])).rows[0]
}
async function report({from,to}){
 return (await pool.query(`SELECT c.name AS category,t.type,COUNT(*)::int AS count,
       SUM(t.amount_kzt)::text AS "totalKzt"
FROM transactions t JOIN categories c ON c.id=t.category_id
WHERE ($1::date IS NULL OR t.date >= $1)
  AND ($2::date IS NULL OR t.date <= $2)
GROUP BY c.name,t.type
ORDER BY SUM(t.amount_kzt) DESC,c.name,t.type`,[from||null,to||null])).rows
}
module.exports={list,find,report}
