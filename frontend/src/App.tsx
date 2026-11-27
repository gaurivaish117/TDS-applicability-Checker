import { Routes, Route } from "react-router-dom";
import
{ Toaster } from "@/components/ui/sonner";
import Checker from "@/pages/Checker";

import Rules from "@/pages/Rules";
import Admin from "@/pages/Admin";

// One
<Route> per page in src/pages; BrowserRouter already wraps this in main.tsx.
export
default function App() {
 return (
 <>
       <Routes>
        <Route path="/"
element={<Checker />} />
          <Route path="/rules" element={<Rules />} />

<Route path="/admin" element={<Admin />} />
           <Route path="*" element={<Checker
<PARSED TEXT FOR PAGE: 50 / 50>
/>} />
    </Routes>
      <Toaster richColors />
 </>

);
}
