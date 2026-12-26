import React, { useState } from 'react';
import { Button, EmptyState, useToast } from '@juninmd/sonido';

interface UnreadableVaultProps {
    onStarted: () => Promise<void>;
}

/** Shown instead of "no accounts yet" when the vault exists but does not open: nothing is lost, and nothing is overwritten. */
const UnreadableVault: React.FC<UnreadableVaultProps> = ({ onStarted }) => {
    const toast = useToast();
    const [confirming, setConfirming] = useState(false);

    const startNewVault = async () => {
        try {
            if (!(await window.electron.startNewVault())) throw new Error('Vault was not replaced');
            await onStarted();
            toast({ title: 'Cofre novo criado', description: 'O cofre antigo continua guardado, cifrado, neste computador.', tone: 'success' });
        } catch (error) {
            console.error('Failed to start a new vault:', error);
            toast({ title: 'Não foi possível criar o cofre novo', tone: 'danger' });
        }
    };

    return (
        <EmptyState
            icon="⚠️"
            title="Seus códigos estão aqui, mas o cofre não abriu"
            description={confirming
                ? 'O cofre atual será guardado como está, ainda cifrado, e você começa com uma lista vazia. Depois, restaure um backup em Configurações.'
                : 'A senha mestra está certa, mas o cofre foi gravado com outra chave ou está danificado. Nada foi apagado, e nada será gravado por cima dele.'}
            action={confirming ? (
                <>
                    <Button onClick={startNewVault}>Guardar o antigo e começar</Button>
                    <Button variant="ghost" onClick={() => setConfirming(false)}>Cancelar</Button>
                </>
            ) : (
                <Button onClick={() => setConfirming(true)}>Começar um cofre novo</Button>
            )}
            titleAs="h2"
        />
    );
};

export default UnreadableVault;
