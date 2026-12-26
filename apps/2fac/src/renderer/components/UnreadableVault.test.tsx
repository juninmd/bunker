import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ToastProvider } from '@juninmd/sonido';
import type { ElectronAPI } from '../types';
import UnreadableVault from './UnreadableVault';

const setup = (startNewVault: jest.Mock) => {
    (window as unknown as { electron: Partial<ElectronAPI> }).electron = { startNewVault };
    const onStarted = jest.fn().mockResolvedValue(undefined);
    render(<ToastProvider><UnreadableVault onStarted={onStarted} /></ToastProvider>);
    return onStarted;
};

describe('UnreadableVault', () => {
    it('explains that nothing was lost and asks before starting a new vault', async () => {
        const startNewVault = jest.fn().mockResolvedValue(true);
        const onStarted = setup(startNewVault);

        expect(screen.getByRole('heading', { name: /o cofre não abriu/ })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Começar um cofre novo' }));
        expect(startNewVault).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
        fireEvent.click(screen.getByRole('button', { name: 'Começar um cofre novo' }));
        fireEvent.click(screen.getByRole('button', { name: 'Guardar o antigo e começar' }));
        await waitFor(() => expect(onStarted).toHaveBeenCalled());
    });

    it('keeps the warning when the new vault could not be created', async () => {
        jest.spyOn(console, 'error').mockImplementation(() => undefined);
        const onStarted = setup(jest.fn().mockResolvedValue(false));

        fireEvent.click(screen.getByRole('button', { name: 'Começar um cofre novo' }));
        fireEvent.click(screen.getByRole('button', { name: 'Guardar o antigo e começar' }));

        expect(await screen.findByText('Não foi possível criar o cofre novo')).toBeInTheDocument();
        expect(onStarted).not.toHaveBeenCalled();
    });
});
