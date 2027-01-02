
import { Suspense } from 'react';
import { AuthBackground, LoginForm } from '@/features/auth';


export default function LoginPage() {
  return (
    <AuthBackground>
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </AuthBackground>
  );
}