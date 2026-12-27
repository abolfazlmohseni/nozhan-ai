ALTER TABLE "customer_contracts"
  DROP CONSTRAINT "customer_contracts_version_fkey";

ALTER TABLE "customer_contracts"
  ADD CONSTRAINT "customer_contracts_version_fkey"
  FOREIGN KEY ("servicePlanId", "contractVersionId")
  REFERENCES "service_plan_contract_versions"("servicePlanId", "id")
  ON DELETE RESTRICT ON UPDATE RESTRICT;
