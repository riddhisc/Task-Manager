import { createContext, useCallback, useContext, useRef, useState } from 'react';
import Modal from '../components/ui/Modal.jsx';
import Button from '../components/ui/Button.jsx';

const ConfirmContext = createContext(null);

// const ok = await confirm({ title, message, confirmLabel, tone: 'danger' | 'primary' })
export function ConfirmProvider({ children }) {
  const [opts, setOpts] = useState(null);
  const resolver = useRef(null);

  const confirm = useCallback((o) => new Promise((resolve) => {
    resolver.current = resolve;
    setOpts(o);
  }), []);

  const finish = (value) => {
    resolver.current?.(value);
    resolver.current = null;
    setOpts(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={!!opts}
        onClose={() => finish(false)}
        title={opts?.title}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => finish(false)}>{opts?.cancelLabel || 'Cancel'}</Button>
            <Button variant={opts?.tone === 'primary' ? 'primary' : 'danger'} onClick={() => finish(true)}>
              {opts?.confirmLabel || 'Confirm'}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink">{opts?.message}</p>
      </Modal>
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used inside ConfirmProvider');
  return ctx;
}
