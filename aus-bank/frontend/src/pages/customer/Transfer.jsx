import TransferFlow from '../../components/TransferFlow';

/** Customer account-to-account transfer flow (entry → confirmation → success). */
export default function Transfer() {
  return <TransferFlow role="CUSTOMER" />;
}
