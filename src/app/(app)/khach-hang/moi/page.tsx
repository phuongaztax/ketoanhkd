import { requireAdmin } from "@/lib/auth";
import { listStaff } from "@/lib/customers-service";
import { getTaxParams } from "@/lib/ledger-service";
import { todayVN } from "@/lib/tax/periods";
import { CustomerForm } from "@/components/customer-form";
import { createCustomer } from "@/app/actions/customers";

export default async function NewCustomerPage() {
  await requireAdmin();
  const [staff, params] = await Promise.all([listStaff(), getTaxParams(todayVN())]);
  return (
    <div className="space-y-4">
      <h1 className="h1">Thêm khách hàng</h1>
      <CustomerForm action={createCustomer} staff={staff} isAdmin params={params} />
    </div>
  );
}
