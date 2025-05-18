import { useEffect } from "react";
import { useLocation } from "wouter";

export default function Home() {
  const [, setLocation] = useLocation();

  // Automatically navigate to kanban board
  useEffect(() => {
    setLocation("/kanban");
  }, [setLocation]);

  return (
    <div className="flex items-center justify-center h-screen bg-gray-50">
      <div className="text-center">
        <h2 className="text-2xl font-semibold text-gray-700">Redirecting to Kanban Board...</h2>
        <p className="mt-2 text-gray-500">You will be redirected automatically</p>
      </div>
    </div>
  );
}
