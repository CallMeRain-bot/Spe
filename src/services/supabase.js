/**
 * Supabase Client for Frontend
 * Handles authentication and real-time subscriptions
 */

import { createClient } from '@supabase/supabase-js';

// Supabase configuration - load from Vite env (.env)
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error('Missing Supabase env vars: set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env');
}

// Create Supabase client với secure options
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
        autoRefreshToken: true,      // Tự động refresh token
        persistSession: true,         // Lưu session vào localStorage
        detectSessionInUrl: true,     // Detect OAuth redirects
        storage: window.localStorage, // Storage cho session
    },
});

/**
 * Get current user session
 * @returns {Promise<Session|null>}
 */
export const getSession = async () => {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) {
        console.error('Error getting session:', error);
        return null;
    }
    return session;
};

/**
 * Get current user
 * @returns {Promise<User|null>}
 */
export const getUser = async () => {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error) {
        console.error('Error getting user:', error);
        return null;
    }
    return user;
};

/**
 * Sign in with email and password
 * @param {string} email 
 * @param {string} password 
 * @returns {Promise<{user, session, error}>}
 */
export const signIn = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
    });
    return { user: data?.user, session: data?.session, error };
};

/**
 * Sign out current user
 * @returns {Promise<{error}>}
 */
export const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    return { error };
};

/**
 * Get access token for API calls
 * @returns {Promise<string|null>}
 */
export const getAccessToken = async () => {
    const session = await getSession();
    return session?.access_token || null;
};
