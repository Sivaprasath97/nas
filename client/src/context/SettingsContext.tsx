import React, { createContext, useState, useContext, useEffect } from 'react';
import axios from 'axios';

const API = import.meta.env.VITE_API_URL;


interface AppSettings {
  app_name: string;
  email: string;
  phone: string;
  address: string;
}

interface SettingsContextType {
  settings: AppSettings | null;
  refreshSettings: () => void;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {

  const [settings, setSettings] = useState<AppSettings | null>(null);

  const fetchSettings = async () => {
    try {
      // API already includes /api, so just fetch /settings or remove duplicate /api
      // VITE_API_URL is http://localhost:5000/api
      const { data } = await axios.get(`${API}/settings`);
      if (data) {
        setSettings(data);
        // Update the page title dynamically
        document.title = data.app_name || 'JewelSave';
        // Update favicon link
        const link = document.querySelector("link[rel~='icon']") as HTMLLinkElement;
        if (link) {
          link.href = '/favicon.ico';
        }
      }
    } catch (error) {
      console.error('Failed to fetch settings', error);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  return (
    <SettingsContext.Provider value={{ settings, refreshSettings: fetchSettings }}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
};
