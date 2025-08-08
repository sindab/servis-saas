import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { supabase, auth, User } from '../lib/supabase';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  signIn: async () => ({ error: null }),
  signOut: async () => {},
});

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const initialized = useRef(false);

  useEffect(() => {
    // Sprečava multiple inicijalizacije
    if (initialized.current) {
      console.log('⚠️ Auth already initialized, skipping...');
      return;
    }
    
    initialized.current = true;
    console.log('🔄 Initializing auth...');
    
    let mounted = true;

    const initializeAuth = async () => {
      try {
        console.log('🔍 Getting session...');
        
        // Dodaj timeout za getSession
        const sessionPromise = supabase.auth.getSession();
        const timeoutPromise = new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Session timeout')), 5000)
        );
        
        let session, error;
        try {
          const result = await Promise.race([sessionPromise, timeoutPromise]);
          session = result.data?.session;
          error = result.error;
          console.log('📋 Session loaded successfully');
        } catch (timeoutError) {
          console.log('⏰ Session timeout, proceeding without session');
          session = null;
          error = null;
        }
        
        if (!mounted) return;
        
        if (error) {
          console.error('❌ Error getting session:', error);
          setUser(null);
          setLoading(false);
          return;
        }

        console.log('📋 Session check:', session?.user?.email || 'No session');

        if (session?.user) {
          console.log('👤 User found in session:', session.user.email);
          
          console.log('🔧 Creating fallback user...');
          // Kreiraj fallback user odmah
          const fallbackUser: User = {
            id: session.user.id,
            email: session.user.email || '',
            full_name: session.user.email?.split('@')[0] || 'User',
            role: 'serviser',
            is_active: true
          };
          
          console.log('✅ Setting fallback user and loading=false');
          // Postavi fallback user odmah
          setUser(fallbackUser);
          setLoading(false);
          
          console.log('🔍 Loading real user data in background...');
          // Pokušaj da učitaš pravi user podatke u pozadini
          try {
            const userData = await auth.getCurrentUser();
            console.log('🔍 getCurrentUser result:', userData ? 'success' : 'null');
            if (mounted && userData) {
              console.log('✅ Real user data loaded:', userData.full_name);
              setUser(userData);
            }
          } catch (userError) {
            console.log('⚠️ getCurrentUser error:', userError);
            console.log('⚠️ Using fallback user data due to error:', userError);
            // Već imamo fallback user, ne treba ništa
          }
        } else {
          console.log('🚫 No session found');
          setUser(null);
          setLoading(false);
        }
      } catch (error) {
        console.error('❌ Error initializing auth:', error);
        if (mounted) {
          setUser(null);
          setLoading(false);
        }
      }
      console.log('🏁 initializeAuth completed');
    };

    // Inicijalizuj auth prvo
    initializeAuth().then(() => {
      // Zatim postavi auth state listener
      const { data: { subscription } } = supabase.auth.onAuthStateChange(
        async (event, session) => {
          if (!mounted) return;
          
          console.log('🔄 Auth state changed:', event, session?.user?.email);
          
          if (event === 'SIGNED_IN' && session?.user) {
            console.log('🔑 User signed in:', session.user.email);
            
            // Kreiraj fallback user odmah
            const fallbackUser: User = {
              id: session.user.id,
              email: session.user.email || '',
              full_name: session.user.email?.split('@')[0] || 'User',
              role: 'serviser',
              is_active: true
            };
            
            setUser(fallbackUser);
            setLoading(false);
            
            // Pokušaj da učitaš pravi user podatke u pozadini
            try {
              const userData = await auth.getCurrentUser();
              if (mounted && userData) {
                console.log('✅ Real user data loaded on sign in:', userData.full_name);
                setUser(userData);
              }
            } catch (error) {
              console.log('⚠️ Using fallback user data on sign in due to error:', error);
              // Već imamo fallback user
            }
          } else if (event === 'SIGNED_OUT' || !session) {
            console.log('🚪 User signed out');
            if (mounted) {
              setUser(null);
              setLoading(false);
            }
          }
        }
      );

      return () => {
        console.log('🧹 Cleaning up auth subscription');
        mounted = false;
        subscription.unsubscribe();
      };
    });
  }, []); // Prazan dependency array je ključan!

  const signIn = async (email: string, password: string) => {
    try {
      console.log('🔐 Attempting sign in for:', email);
      const { error } = await auth.signIn(email, password);
      return { error };
    } catch (error) {
      console.error('❌ Sign in error:', error);
      return { error };
    }
  };

  const signOut = async () => {
    try {
      console.log('🚪 Signing out...');
      await auth.signOut();
    } catch (error) {
      console.error('❌ Sign out error:', error);
    }
  };

  const value = {
    user,
    loading,
    signIn,
    signOut,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};