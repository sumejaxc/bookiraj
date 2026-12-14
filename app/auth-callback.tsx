import { useRouter } from 'expo-router';
import { useEffect } from 'react';

// Android can also open the Google redirect as a route. signInWithGoogle reads the
// tokens, so just return to where the user was.
export default function AuthCallback() {
  const router = useRouter();
  useEffect(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);
  return null;
}
