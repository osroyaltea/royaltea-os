import { ModalProvider } from './context/ModalContext';
import { DossierModal } from './components/DossierModal';
import ShellLayout from './components/Shell/ShellLayout';
import SuccessPage from './SuccessPage';
import { ProjectProvider } from './context/ProjectContext';
import { BookingFlow } from './components/Booking/BookingFlow';
import { Homepage } from './components/Homepage/Homepage';
import { IntakeFlow } from './components/Intake/IntakeFlow';

export default function App() {
  const path = window.location.pathname;

  if (path === '/success') return <SuccessPage />;
  if (path === '/intake')  return <IntakeFlow />;
  if (path === '/book')    return <BookingFlow />;
  if (path === '/')        return <Homepage />;

  // /system or any other path → internal dashboard
  return (
    <ModalProvider>
      <ProjectProvider>
        <ShellLayout />
      </ProjectProvider>
      <DossierModal />
    </ModalProvider>
  );
}
