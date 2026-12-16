import type { BankAccount } from "@/lib/woocommerce/types";

type BankTransferAccountsProps = {
  accounts: BankAccount[];
};

export default function BankTransferAccounts({ accounts }: BankTransferAccountsProps) {
  if (accounts.length === 0) return null;

  return (
    <section className="mt-5 text-center">
      <h2 className="font-head text-[18px] font-semibold text-navy">บัญชีสำหรับโอนเงิน</h2>
      <div className="mt-3 space-y-2">
        {accounts.map((account, index) => (
          <div
            key={`${account.bankName}-${account.accountNumber}-${index}`}
            className="rounded-[10px] border border-border bg-sky-soft px-4 py-3 text-center"
          >
            <p className="font-semibold text-navy">{account.bankName}</p>
            <p className="text-[20px] font-semibold text-navy select-all">{account.accountNumber}</p>
            <p className="text-sm text-body">{account.accountName}</p>
            {account.branch.length > 0 ? (
              <p className="text-sm text-body">สาขา {account.branch}</p>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}
