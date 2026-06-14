import { useState, useEffect } from "react";

export function useRouter() {
  const [path, setPath] = useState<string>(() => {
    const hash = window.location.hash;
    return hash ? hash.replace("#", "") : "/login";
  });

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash;
      setPath(hash ? hash.replace("#", "") : "/login");
    };

    window.addEventListener("hashchange", handleHashChange);
    return () => {
      window.removeEventListener("hashchange", handleHashChange);
    };
  }, []);

  const navigate = (newPath: string) => {
    window.location.hash = newPath;
  };

  return {
    path,
    navigate
  };
}
