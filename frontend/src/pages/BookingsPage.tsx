import { Layout } from '../components/Layout';

export function BookingsPage() {
  return (
    <Layout>
      <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">My Bookings</h1>
        <p className="mt-2 text-sm text-slate-600">
          Your confirmed and cancelled ticket reservations will appear here.
        </p>
      </div>
    </Layout>
  );
}
