ALTER TABLE "customers" ADD COLUMN "revenue_group" integer DEFAULT 2 NOT NULL;--> statement-breakpoint
UPDATE "customers" SET "revenue_group" = CASE
  WHEN "tax_method" = 'exempt' THEN 1
  WHEN "tax_method" = 'income' AND "expected_annual_revenue" > 50000000000 THEN 4
  WHEN "tax_method" = 'income' AND "expected_annual_revenue" > 3000000000 THEN 3
  ELSE 2 END;
