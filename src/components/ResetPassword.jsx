import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import './Auth.css';

const ResetPassword = () => {
  const { updatePassword } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      await updatePassword(password);
    } catch (updateError) {
      setError(updateError.message || 'An error occurred. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-background">
        <div className="auth-gradient"></div>
      </div>
      <form
        onSubmit={handleSubmit}
        style={{
          position: 'relative',
          zIndex: 1,
          width: '100%',
          maxWidth: '26rem',
          padding: '2rem',
          borderRadius: '1.5rem',
          background: 'rgba(255, 255, 255, 0.12)',
          backdropFilter: 'blur(20px)',
          border: '1px solid rgba(255, 255, 255, 0.2)'
        }}
      >
        <h2 style={{ color: 'white', marginBottom: '1.25rem' }}>Choose a new password</h2>
        {error && <div role="alert" style={{ color: '#fecaca', marginBottom: '1rem' }}>{error}</div>}
        <div className="form-group">
          <label htmlFor="newPassword">
            <Lock size={18} />
            New Password
          </label>
          <input
            id="newPassword"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={loading}
          />
        </div>
        <div className="form-group">
          <label htmlFor="confirmNewPassword">
            <Lock size={18} />
            Confirm Password
          </label>
          <input
            id="confirmNewPassword"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            disabled={loading}
          />
        </div>
        <button type="submit" className="auth-submit-btn" disabled={loading}>
          {loading ? 'Saving...' : 'Save password'}
        </button>
      </form>
    </div>
  );
};

export default ResetPassword;
