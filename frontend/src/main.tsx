import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";
import { Layout } from "./components/Layout";
import { isContractConfigured } from "./lib/contract";
import { MyBountiesPage } from "./pages/MyBountiesPage";
import { PostTaskPage } from "./pages/PostTaskPage";
import { TaskDetailPage } from "./pages/TaskDetailPage";
import { TasksPage } from "./pages/TasksPage";
import { WalletProvider } from "./wallet/WalletProvider";
import "./styles.css";

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 3_000 } } });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {isContractConfigured ? (
      <QueryClientProvider client={queryClient}>
        <WalletProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<Layout />}>
                <Route index element={<TasksPage />} />
                <Route path="tasks/:id" element={<TaskDetailPage />} />
                <Route path="post" element={<PostTaskPage />} />
                <Route path="me" element={<MyBountiesPage />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </WalletProvider>
      </QueryClientProvider>
    ) : (
      <main className="app">
        <h1>✅ Task Bounties</h1>
        <p className="error">
          No contract address yet. Deploy the contract (<code>npm run deploy:local</code> or <code>npm run deploy:sepolia</code>), run{" "}
          <code>npm run export</code>, then restart the frontend.
        </p>
      </main>
    )}
  </StrictMode>,
);
