import { Layout } from '../components/Layout';

export function AdminPage() {
  return (
    <Layout>
      <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">
          Admin Event Management
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Create, update, delete events, and manage seat inventory here.
        </p>
      </div>
    </Layout>
  );
}
