import { asc, isNull } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { ActionForm } from "@/components/action-form";
import { addRuleAction, deleteRuleAction } from "@/app/actions/admin";

const DIR = { in: "Tiền vào", out: "Tiền ra", any: "Cả hai" } as const;

export default async function RulesPage() {
  const db = await getDb();
  const rules = await db.select().from(s.categoryRules).where(isNull(s.categoryRules.customerId)).orderBy(asc(s.categoryRules.priority), asc(s.categoryRules.id));
  return (
    <div className="space-y-5">
      <h1 className="h1">Quy tắc phân loại sao kê (dùng chung)</h1>
      <p className="max-w-3xl text-sm text-muted">Khi tải sao kê, nội dung giao dịch được so khớp (không dấu, không phân biệt hoa thường, theo nguyên từ) với các từ khóa dưới đây để gợi ý phân loại. Nhiều từ khóa ngăn cách bằng dấu <code>|</code>. Số ưu tiên nhỏ được xét trước. Quy tắc riêng của từng khách (nếu có) luôn được ưu tiên hơn quy tắc chung. Phân loại chỉ là gợi ý — giao dịch vẫn cần nhân viên duyệt.</p>
      <section className="card overflow-hidden">
        <table className="tbl">
          <thead><tr><th>Ưu tiên</th><th>Từ khóa</th><th>Chiều</th><th>Phân loại gợi ý</th><th /></tr></thead>
          <tbody>
            {rules.map((r) => (
              <tr key={r.id}>
                <td className="num">{r.priority}</td>
                <td className="font-mono text-xs">{r.pattern}</td>
                <td>{DIR[r.direction]}</td>
                <td>{r.category}</td>
                <td>
                  <ActionForm action={deleteRuleAction} confirm="Xóa quy tắc này?">
                    <input type="hidden" name="id" value={r.id} />
                    <button className="btn btn-sm btn-danger">Xóa</button>
                  </ActionForm>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="card max-w-4xl p-5">
        <h2 className="h2 mb-3">Thêm quy tắc</h2>
        <ActionForm action={addRuleAction} className="grid grid-cols-[2fr_1fr_2fr_6rem_auto] items-end gap-3">
          <div><label className="label">Từ khóa (VD: tien dien|evn)</label><input className="input" name="pattern" required /></div>
          <div><label className="label">Chiều</label><select className="input" name="direction"><option value="any">Cả hai</option><option value="in">Tiền vào</option><option value="out">Tiền ra</option></select></div>
          <div><label className="label">Phân loại</label><input className="input" name="category" required /></div>
          <div><label className="label">Ưu tiên</label><input className="input" name="priority" defaultValue="100" /></div>
          <button className="btn btn-primary">Thêm</button>
        </ActionForm>
      </section>
    </div>
  );
}
