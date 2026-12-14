import { Link } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, View } from 'react-native';
import { Button, Card, Field, Screen, T } from '@/components/ui';
import { authErrorMessage, useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { isFirebaseConfigured } from '@/lib/firebase';

export default function SignIn() {
  const { signIn, resetPassword } = useAuth();
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError(null);
    if (!email || !password) return setError('Enter your email and password.');
    setLoading(true);
    try {
      await signIn(email, password);
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const forgot = async () => {
    if (!email) return setError('Type your email first, then tap “Forgot password”.');
    try {
      await resetPassword(email);
      Alert.alert('Check your inbox', 'We sent you a link to reset your password.');
    } catch (e) {
      setError(authErrorMessage(e));
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen style={{ justifyContent: 'center', flexGrow: 1 }}>
        <View style={{ alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <T style={{ fontSize: 64 }}>🌤️</T>
          <T variant="title">Serene</T>
          <T variant="muted" style={{ textAlign: 'center' }}>Your private mood journal. Notice patterns, name triggers, breathe.</T>
        </View>
        {!isFirebaseConfigured ? (
          <Card style={{ borderColor: colors.danger }}>
            <T variant="small" style={{ color: colors.danger }}>Firebase is not configured. Copy .env.example to .env and fill in your Firebase keys (see README).</T>
          </Card>
        ) : null}
        <Card style={{ gap: 14 }}>
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="you@example.com" />
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" placeholder="••••••••" onSubmitEditing={submit} />
          {error ? <T variant="small" style={{ color: colors.danger }}>{error}</T> : null}
          <Button title="Sign in" onPress={submit} loading={loading} />
          <Button title="Forgot password?" variant="ghost" onPress={forgot} />
        </Card>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
          <T variant="muted">New here?</T>
          <Link href="/sign-up">
            <T style={{ color: colors.primary, fontWeight: '600' }}>Create an account</T>
          </Link>
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}
