import React, { createContext, useContext, useState, useEffect } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, spacing, borderRadius, typography } from './tokens';

const THEME_KEY = '@fuelpt_theme';

type ColorTheme = typeof colors.light;

export interface Theme {
  colors: ColorTheme;
  spacing: typeof spacing;
  borderRadius: typeof borderRadius;
  typography: typeof typography;
  isDark: boolean;
}

const lightTheme: Theme = {
  colors: colors.light,
  spacing,
  borderRadius,
  typography,
  isDark: false,
};

const darkTheme: Theme = {
  colors: colors.dark,
  spacing,
  borderRadius,
  typography,
  isDark: true,
};

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  setThemeFormat: (format: 'light' | 'dark' | 'system') => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemColorScheme = useColorScheme();
  
  const [themeFormat, setThemeFormatState] = useState<'light' | 'dark' | 'system'>('system');
  const [isDark, setIsDark] = useState<boolean>(systemColorScheme === 'dark');

  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY).then((saved) => {
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        setThemeFormatState(saved);
      }
    });
  }, []);

  useEffect(() => {
    if (themeFormat === 'system') {
      setIsDark(systemColorScheme === 'dark');
    } else {
      setIsDark(themeFormat === 'dark');
    }
  }, [themeFormat, systemColorScheme]);

  const toggleTheme = () => {
    const newFormat = isDark ? 'light' : 'dark';
    setThemeFormat(newFormat);
  };

  const setThemeFormat = (format: 'light' | 'dark' | 'system') => {
    setThemeFormatState(format);
    AsyncStorage.setItem(THEME_KEY, format);
  };

  const theme = isDark ? darkTheme : lightTheme;

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setThemeFormat }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
