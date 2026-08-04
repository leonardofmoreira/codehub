import { Route, Routes } from "react-router-dom";
import { Nav } from "./components/layout/Nav";
import { ChatPage } from "./pages/ChatPage";
import { SearchPage } from "./pages/SearchPage";
import { ComparePage } from "./pages/ComparePage";

export function App() {
  return (
    <div className="flex min-h-screen flex-col bg-ink-50 text-ink-800 dark:bg-ink-950 dark:text-ink-100">
      <Nav />
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-6">
        <Routes>
          <Route path="/" element={<ChatPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/compare" element={<ComparePage />} />
        </Routes>
      </main>
    </div>
  );
}
