import { Suspense } from 'react';
import { AuthBackground } from '../../../features/auth/components/AuthBackground';
import { RegisterForm } from '../../../features/auth/components/RegisterForm';

export default function RegisterPage() {
  return (
    <AuthBackground>
      <Suspense fallback={null}>
        <RegisterForm />
      </Suspense>
    </AuthBackground>
  );
}
