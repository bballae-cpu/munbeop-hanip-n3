import { Layout } from './components/Layout';
import { useAppStore } from './store/useAppStore';
import { HomePage } from './features/home/HomePage';
import { DictionaryPage } from './features/dictionary/DictionaryPage';
import { VocabPage } from './features/vocab/VocabPage';
import { QuizPage } from './features/quiz/QuizPage';
import { RecordsPage } from './features/records/RecordsPage';
import { SyncStatus } from './components/SyncStatus';
import { ClozePage } from './features/cloze/ClozePage';

export default function App() {
  const activeTab = useAppStore((s) => s.activeTab);
  const activeClozeSession = useAppStore((s) => s.activeClozeSession);

  let page;
  if (activeClozeSession) {
    page = <ClozePage />;
  } else {
    switch (activeTab) {
      case 'dictionary':
        page = <DictionaryPage />;
        break;
      case 'vocab':
        page = <VocabPage />;
        break;
      case 'quiz':
        page = <QuizPage />;
        break;
      case 'records':
        page = (
          <>
            <SyncStatus />
            <RecordsPage />
          </>
        );
        break;
      default:
        page = <HomePage />;
    }
  }

  return <Layout>{page}</Layout>;
}
