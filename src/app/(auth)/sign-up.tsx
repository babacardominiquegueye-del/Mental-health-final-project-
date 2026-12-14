import { Link } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { Button, Card, Field, Screen, T } from '@/components/ui';
import { authErrorMessage, useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';

export default function SignUp() {
  const { signUp } = useAuth();
  const { colors } = useTheme();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError(null);
    if (!name.trim()) return setError('Tell us what to call you.');
    if (password.length < 6) return setError('Password should be at least 6 characters.');
    if (password !== confirm) return setError('Passwords do not match.');
    setLoading(true);
    try {
      await signUp(name, email, password);
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen style={{ justifyContent: 'center', flexGrow: 1 }}>
        <View style={{ gap: 6 }}>
          <T variant="title">Create your journal</T>
          <T variant="muted">Entries are private to your account and protected by server-side security rules.</T>
        </View>
        <Card style={{ gap: 14 }}>
          <Field label="Name" value={name} onChangeText={setName} autoComplete="name" placeholder="Your first name" />
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="you@example.com" />
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" placeholder="At least 6 characters" />
          <Field label="Confirm password" value={confirm} onChangeText={setConfirm} secureTextEntry autoComplete="new-password" />
          {error ? <T variant="small" style={{ color: colors.danger }}>{error}</T> : null}
          <Button title="Create account" onPress={submit} loading={loading} />
        </Card>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
          <T variant="muted">Already have an account?</T>
          <Link href="/sign-in">
            <T style={{ color: colors.primary, fontWeight: '600' }}>Sign in</T>
          </Link>
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}
