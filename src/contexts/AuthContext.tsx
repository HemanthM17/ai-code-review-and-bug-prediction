import { getUsageSummary } from "@/services/usageApi";
import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

type UserPlan = 'free' | 'pro';

interface Profile {
  id: string;
  user_id: string;
  email: string | null;
  display_name: string | null;
  avatar_url: string | null;
  plan: UserPlan;
  created_at: string;
  updated_at: string;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  isLoading: boolean;
  isPro: boolean;
  isPlanLoading: boolean;
  subscriptionPlan: UserPlan | null;
  signUp: (email: string, password: string, displayName?: string) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signInWithGoogle: () => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchProfile = async (userId: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (!error && data) {
      setProfile(data as Profile);
    }
  };

  const refreshProfile = async () => {
    if (user) {
      await fetchProfile(user.id);
    }
  };

  useEffect(() => {
    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        
        // Defer profile fetch with setTimeout to avoid deadlock
        if (session?.user) {
          setTimeout(() => {
            fetchProfile(session.user.id);
          }, 0);
        } else {
          setProfile(null);
        }
        setIsLoading(false);
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id);
      }
      setIsLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signUp = async (email: string, password: string, displayName?: string) => {
    const redirectUrl = `${window.location.origin}/`;
    
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: {
          full_name: displayName || email.split('@')[0],
        },
      },
    });
    return { error: error as Error | null };
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error: error as Error | null };
  };

  const signInWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/`,
      },
    });
    return { error: error as Error | null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setProfile(null);
  };

  const [verifiedPlan, setVerifiedPlan] = useState<{
    userId: string;
    plan: UserPlan;
  } | null>(null);

  const [planLoading, setPlanLoading] = useState(true);

  const userId = user?.id;

  useEffect(() => {
    let active = true;
    let controller: AbortController | undefined;

    setVerifiedPlan(null);

    if (!userId) {
      setPlanLoading(false);
      return;
    }

    const refreshPlan = async () => {
      controller?.abort();

      const request = new AbortController();
      controller = request;

      setPlanLoading(true);

      try {
        const result = await getUsageSummary(request.signal);

        if (!active || request.signal.aborted) return;

        if (result.plan !== 'free' && result.plan !== 'pro') {
          throw new Error('Invalid subscription plan');
        }

        setVerifiedPlan({
          userId,
          plan: result.plan
        });

      } catch {
        if (active && !request.signal.aborted) {
          setVerifiedPlan(null);
        }
      } finally {
        if (active && !request.signal.aborted) {
          setPlanLoading(false);
        }
      }
    };

    void refreshPlan();

    const refresh = () => {
      void refreshPlan();
    };

    const interval = window.setInterval(refresh, 60000);

    window.addEventListener('focus', refresh);

    return () => {
      active = false;
      controller?.abort();
      window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
    };

  }, [userId]);

  const subscriptionPlan =
    userId && verifiedPlan?.userId === userId
      ? verifiedPlan.plan
      : null;

  const isPro = subscriptionPlan === 'pro';
  const isPlanLoading = Boolean(userId) && planLoading;

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        isLoading,
        isPro,
        isPlanLoading,
        subscriptionPlan,
        signUp,
        signIn,
        signInWithGoogle,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
