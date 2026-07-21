import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Layout from './components/Layout.jsx';

import Login from './pages/Login.jsx';
import ForceResetPassword from './pages/ForceResetPassword.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Projects from './pages/Projects.jsx';
import NewProject from './pages/NewProject.jsx';
import ProjectDetail from './pages/ProjectDetail.jsx';
import Requisitions from './pages/Requisitions.jsx';
import NewRequisition from './pages/NewRequisition.jsx';
import RequisitionDetail from './pages/RequisitionDetail.jsx';
import Retirements from './pages/Retirements.jsx';
import NewRetirement from './pages/NewRetirement.jsx';
import RetirementDetail from './pages/RetirementDetail.jsx';
import Closures from './pages/Closures.jsx';
import ClosureDetail from './pages/ClosureDetail.jsx';
import NewClosure from './pages/NewClosure.jsx';
import Staff from './pages/Staff.jsx';
import Vendors from './pages/Vendors.jsx';
import PurchaseOrders from './pages/PurchaseOrders.jsx';
import NewPurchaseOrder from './pages/NewPurchaseOrder.jsx';
import PurchaseOrderDetail from './pages/PurchaseOrderDetail.jsx';
import Assets from './pages/Assets.jsx';
import Leave from './pages/Leave.jsx';
import Reports from './pages/Reports.jsx';
import Clients from './pages/Clients.jsx';
import Samples from './pages/Samples.jsx';
import NewSample from './pages/NewSample.jsx';
import SampleDetail from './pages/SampleDetail.jsx';
import Proposals from './pages/Proposals.jsx';
import NewProposal from './pages/NewProposal.jsx';
import ProposalDetail from './pages/ProposalDetail.jsx';
import Innovations from './pages/Innovations.jsx';
import NewInnovation from './pages/NewInnovation.jsx';
import InnovationDetail from './pages/InnovationDetail.jsx';
import PublicCatalog from './pages/PublicCatalog.jsx';
import PublicAdvisories from './pages/PublicAdvisories.jsx';
import AskQuestion from './pages/AskQuestion.jsx';
import CheckStatus from './pages/CheckStatus.jsx';
import Advisories from './pages/Advisories.jsx';
import FarmerQueries from './pages/FarmerQueries.jsx';
import PublicRepository from './pages/PublicRepository.jsx';
import PublicMonitoring from './pages/PublicMonitoring.jsx';
import Repository from './pages/Repository.jsx';
import Monitoring from './pages/Monitoring.jsx';

function Protected({ children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.must_reset_password) return <ForceResetPassword />;
  return <Layout>{children}</Layout>;
}

export default function App() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/catalog" element={<PublicCatalog />} />
      <Route path="/advisories" element={<PublicAdvisories />} />
      <Route path="/ask" element={<AskQuestion />} />
      <Route path="/check-status" element={<CheckStatus />} />
      <Route path="/repository" element={<PublicRepository />} />
      <Route path="/monitoring" element={<PublicMonitoring />} />
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/" element={<Protected><Dashboard /></Protected>} />
      <Route path="/projects" element={<Protected><Projects /></Protected>} />
      <Route path="/projects/new" element={<Protected><NewProject /></Protected>} />
      <Route path="/projects/:id" element={<Protected><ProjectDetail /></Protected>} />
      <Route path="/requisitions" element={<Protected><Requisitions /></Protected>} />
      <Route path="/requisitions/new" element={<Protected><NewRequisition /></Protected>} />
      <Route path="/requisitions/:id" element={<Protected><RequisitionDetail /></Protected>} />
      <Route path="/retirements" element={<Protected><Retirements /></Protected>} />
      <Route path="/retirements/new" element={<Protected><NewRetirement /></Protected>} />
      <Route path="/retirements/:id" element={<Protected><RetirementDetail /></Protected>} />
      <Route path="/closures" element={<Protected><Closures /></Protected>} />
      <Route path="/closures/new" element={<Protected><NewClosure /></Protected>} />
      <Route path="/closures/:id" element={<Protected><ClosureDetail /></Protected>} />
      <Route path="/staff" element={<Protected><Staff /></Protected>} />
      <Route path="/vendors" element={<Protected><Vendors /></Protected>} />
      <Route path="/purchase-orders" element={<Protected><PurchaseOrders /></Protected>} />
      <Route path="/purchase-orders/new" element={<Protected><NewPurchaseOrder /></Protected>} />
      <Route path="/purchase-orders/:id" element={<Protected><PurchaseOrderDetail /></Protected>} />
      <Route path="/assets" element={<Protected><Assets /></Protected>} />
      <Route path="/leave" element={<Protected><Leave /></Protected>} />
      <Route path="/reports" element={<Protected><Reports /></Protected>} />
      <Route path="/clients" element={<Protected><Clients /></Protected>} />
      <Route path="/samples" element={<Protected><Samples /></Protected>} />
      <Route path="/samples/new" element={<Protected><NewSample /></Protected>} />
      <Route path="/samples/:id" element={<Protected><SampleDetail /></Protected>} />
      <Route path="/proposals" element={<Protected><Proposals /></Protected>} />
      <Route path="/proposals/new" element={<Protected><NewProposal /></Protected>} />
      <Route path="/proposals/:id" element={<Protected><ProposalDetail /></Protected>} />
      <Route path="/innovations" element={<Protected><Innovations /></Protected>} />
      <Route path="/innovations/new" element={<Protected><NewInnovation /></Protected>} />
      <Route path="/innovations/:id" element={<Protected><InnovationDetail /></Protected>} />
      <Route path="/ext/advisories" element={<Protected><Advisories /></Protected>} />
      <Route path="/ext/queries" element={<Protected><FarmerQueries /></Protected>} />
      <Route path="/ext/repository" element={<Protected><Repository /></Protected>} />
      <Route path="/ext/monitoring" element={<Protected><Monitoring /></Protected>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
