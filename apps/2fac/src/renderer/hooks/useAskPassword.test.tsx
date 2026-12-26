import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useAskPassword, type PasswordQuestion } from './useAskPassword';

const question: PasswordQuestion = { title: 'Senha do backup', description: 'Escolha a senha', confirmLabel: 'Exportar' };

const setup = (asked: PasswordQuestion) => {
    const onAnswer = jest.fn();
    const Host = () => {
        const [isLocked, setIsLocked] = React.useState(false);
        const [askPassword, dialog] = useAskPassword(isLocked);
        if (isLocked) return <button onClick={() => setIsLocked(false)}>Desbloquear</button>;
        return <><button onClick={() => setIsLocked(true)}>Bloquear</button><button onClick={async () => onAnswer(await askPassword(asked))}>Perguntar</button>{dialog}</>;
    };
    render(<Host />);
    fireEvent.click(screen.getByText('Perguntar'));
    return onAnswer;
};
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const confirm = () => screen.getByRole('button', { name: 'Exportar' });

describe('useAskPassword', () => {
    it('resolves with the typed password and forgets it', async () => {
        const onAnswer = setup(question);
        expect(screen.getByRole('dialog', { name: 'Senha do backup' })).toBeInTheDocument();
        expect(confirm()).toBeDisabled();

        type('Senha', 'minha senha');
        fireEvent.submit(screen.getByLabelText('Senha').closest('form')!);

        await waitFor(() => expect(onAnswer).toHaveBeenCalledWith('minha senha'));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        fireEvent.click(screen.getByText('Perguntar'));
        expect(screen.getByLabelText('Senha')).toHaveValue('');
    });

    it('resolves with null when cancelled', async () => {
        const onAnswer = setup(question);
        fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
        await waitFor(() => expect(onAnswer).toHaveBeenCalledWith(null));
    });

    it('gives up and forgets the typed password when the app locks', async () => {
        const onAnswer = setup(question);
        type('Senha', 'minha senha');
        fireEvent.click(screen.getByText('Bloquear'));
        await waitFor(() => expect(onAnswer).toHaveBeenCalledWith(null));

        fireEvent.click(screen.getByText('Desbloquear'));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        fireEvent.click(screen.getByText('Perguntar'));
        expect(screen.getByLabelText('Senha')).toHaveValue('');
    });

    it('does not accept a new password that was typed differently the second time', async () => {
        const onAnswer = setup({ ...question, isNew: true });
        type('Senha', 'senha certa');
        type('Repita a senha', 'senha crta');
        expect(screen.getByText('As senhas não conferem')).toBeInTheDocument();
        fireEvent.submit(screen.getByLabelText('Senha').closest('form')!);
        expect(confirm()).toBeDisabled();
        expect(onAnswer).not.toHaveBeenCalled();

        type('Repita a senha', 'senha certa');
        fireEvent.submit(screen.getByLabelText('Senha').closest('form')!);
        await waitFor(() => expect(onAnswer).toHaveBeenCalledWith('senha certa'));
    });
});
