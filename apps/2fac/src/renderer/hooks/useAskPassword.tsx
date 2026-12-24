import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Button, Dialog, TextField } from '@juninmd/sonido';

export interface PasswordQuestion {
    title: string;
    description: string;
    confirmLabel: string;
    /** Asks twice. For a password being created: a typo here would leave a backup nobody can open. */
    isNew?: boolean;
}

/**
 * Electron has no window.prompt(): it throws. Resolves with the password, or null when the person gives up.
 * Pass `isLocked`: locking the app also gives up, so nothing typed survives behind the lock screen.
 */
export const useAskPassword = (isLocked = false): [(question: PasswordQuestion) => Promise<string | null>, React.ReactNode] => {
    const [question, setQuestion] = useState<PasswordQuestion | null>(null);
    const [password, setPassword] = useState('');
    const [repeated, setRepeated] = useState('');
    const answer = useRef<((password: string | null) => void) | null>(null);
    const formId = useId();

    const askPassword = useCallback((next: PasswordQuestion) => new Promise<string | null>(resolve => {
        answer.current?.(null);
        answer.current = resolve;
        setQuestion(next);
    }), []);

    // The dialog opens in its own effect, which would leave the focus on the close button.
    useEffect(() => {
        if (question) document.getElementById(formId)?.querySelector('input')?.focus();
    }, [question, formId]);

    const finish = (result: string | null) => {
        answer.current?.(result);
        answer.current = null;
        setQuestion(null);
        setPassword('');
        setRepeated('');
    };

    useEffect(() => {
        if (isLocked) finish(null);
    }, [isLocked]);

    const differs = !!question?.isNew && repeated.length > 0 && repeated !== password;
    const ready = password.length > 0 && (!question?.isNew || repeated === password);

    return [askPassword, question && (
        <Dialog
            open
            onClose={() => finish(null)}
            title={question.title}
            description={question.description}
            footer={
                <>
                    <Button variant="ghost" onClick={() => finish(null)}>Cancelar</Button>
                    <Button type="submit" form={formId} disabled={!ready}>{question.confirmLabel}</Button>
                </>
            }
        >
            <form
                id={formId}
                className="ask-password"
                onSubmit={event => {
                    event.preventDefault();
                    if (ready) finish(password);
                }}
                // Esc closes only this dialog; the window shortcut would also close Settings behind it.
                onKeyDown={event => { if (event.key === 'Escape') event.stopPropagation(); }}
            >
                <TextField label="Senha" type="password" value={password} onChange={event => setPassword(event.target.value)} />
                {question.isNew && (
                    <TextField
                        label="Repita a senha"
                        type="password"
                        value={repeated}
                        onChange={event => setRepeated(event.target.value)}
                        {...(differs ? { error: 'As senhas não conferem' } : {})}
                    />
                )}
            </form>
        </Dialog>
    )];
};
