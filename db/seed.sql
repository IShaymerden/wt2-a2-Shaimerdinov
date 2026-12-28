INSERT INTO accounts(name,balance_kzt) VALUES
('Main',500000),
('Cash',500000),
('Savings',500000),
('Travel',500000),
('Study',500000);
INSERT INTO categories(name,kind) VALUES
('Salary','income'),
('Freelance','income'),
('Gift','income'),
('Groceries','expense'),
('Dining','expense'),
('Transport','expense'),
('Housing','expense'),
('Education','expense'),
('Health','expense'),
('Other','both');

-- Historical sample values; 1 USD = 500 KZT in the example.
INSERT INTO transactions(id,account_id,category_id,amount,type,date,currency,note,amount_kzt)
SELECT v.id::uuid,a.id,c.id,v.amount,v.kind,v.day::date,v.currency,v.note,v.kzt
FROM (VALUES
('de24ec6a-b523-4ae3-89cf-128c75d57a20','Main','Groceries',8650,'expense','2026-12-18','KZT','Weekly market',8650),
('de24ec6a-b523-4ae3-89cf-128c75d57a21','Cash','Salary',240000,'income','2026-12-17','KZT','December payroll',240000),
('de24ec6a-b523-4ae3-89cf-128c75d57a22','Savings','Transport',1800,'expense','2026-12-16','KZT','Metro pass',1800),
('de24ec6a-b523-4ae3-89cf-128c75d57a23','Travel','Dining',4290,'expense','2026-12-15','KZT','Lunch at Central',4290),
('de24ec6a-b523-4ae3-89cf-128c75d57a24','Study','Housing',95000,'expense','2026-12-14','KZT','Apartment rent',95000),
('de24ec6a-b523-4ae3-89cf-128c75d57a25','Main','Freelance',38000,'income','2026-12-13','KZT','Website design',38000),
('de24ec6a-b523-4ae3-89cf-128c75d57a26','Cash','Education',17500,'expense','2026-12-12','KZT','JavaScript course',17500),
('de24ec6a-b523-4ae3-89cf-128c75d57a27','Savings','Dining',3500,'expense','2026-12-11','KZT','Coffee with Iskander Shaimerdinov',3500),
('de24ec6a-b523-4ae3-89cf-128c75d57a28','Travel','Groceries',8200,'expense','2026-12-10','KZT','Fruit and vegetables',8200),
('de24ec6a-b523-4ae3-89cf-128c75d57a29','Study','Education',18,'expense','2026-12-09','USD','Online workshop',9000),
('de24ec6a-b523-4ae3-89cf-128c75d57a30','Main','Transport',12000,'expense','2026-12-08','KZT','Rail ticket',12000),
('de24ec6a-b523-4ae3-89cf-128c75d57a31','Cash','Freelance',35000,'income','2026-12-07','KZT','Logo commission',35000)
) AS v(id,account,category,amount,kind,day,currency,note,kzt)
JOIN accounts a ON a.name=v.account JOIN categories c ON c.name=v.category;
UPDATE accounts a SET balance_kzt = balance_kzt + (
 SELECT SUM(CASE WHEN type='income' THEN amount_kzt ELSE -amount_kzt END)
 FROM transactions WHERE account_id=a.id
);
INSERT INTO receipts(transaction_id,reference) VALUES
('de24ec6a-b523-4ae3-89cf-128c75d57a20','DEMO-100'),
('de24ec6a-b523-4ae3-89cf-128c75d57a21','DEMO-101'),
('de24ec6a-b523-4ae3-89cf-128c75d57a22','DEMO-102'),
('de24ec6a-b523-4ae3-89cf-128c75d57a23','DEMO-103'),
('de24ec6a-b523-4ae3-89cf-128c75d57a24','DEMO-104');
