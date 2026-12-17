import TransferFlow from '../../components/TransferFlow';

/**
 * Employee account-to-account transfer flow. Staff transfer from their own
 * authorised personal account to a customer account — customer accounts can
 * only ever be credited here, never used as a funding source.
 */
export default function EmployeeTransfer() {
  return <TransferFlow role="EMPLOYEE" />;
}
