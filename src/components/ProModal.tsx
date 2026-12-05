import { useState } from 'react';
import { CheckCircle2, KeyRound, X } from 'lucide-react';
import {
  clearStoredLicense,
  saveStoredLicense,
  verifyLicenseKey,
  type LicenseStatus
} from '../lib/license';

interface ProModalProps {
  open: boolean;
  onClose: () => void;
  locale: 'zh' | 'en';
  licenseStatus: LicenseStatus;
  onLicenseChange: () => void;
}

export function ProModal({
  open,
  onClose,
  locale,
  licenseStatus,
  onLicenseChange
}: ProModalProps) {
  const [inputKey, setInputKey] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;
  const isZh = locale === 'zh';

  function handleActivate(e: React.FormEvent) {
    e.preventDefault();
    const res = verifyLicenseKey(inputKey);
    if (!res.valid) {
      setErrorMsg(isZh ? '激活码无效，请核对 PPACK- 开头的完整密钥。' : 'Invalid PPACK- license key.');
      return;
    }
    if (!saveStoredLicense(inputKey.trim())) {
      setErrorMsg(
        isZh ? '浏览器禁止写入本地存储，无法保存激活状态。' : 'Browser blocked local storage.'
      );
      return;
    }
    setErrorMsg(null);
    setInputKey('');
    onLicenseChange();
  }

  function handleDeactivate() {
    if (!clearStoredLicense()) {
      setErrorMsg(isZh ? '无法清除本地授权缓存。' : 'Failed to clear license.');
      return;
    }
    setErrorMsg(null);
    onLicenseChange();
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 17 }}>
              {isZh ? '激活 PhotoPack Pro 永久版' : 'Activate PhotoPack Pro'}
            </h2>
            <p style={{ margin: '3px 0 0', fontSize: 12.5, color: '#64748B' }}>
              {isZh
                ? '解锁全部 6 种证件照尺寸（含驾照/护照/美签/教资）与无限电商主图批量打包'
                : 'Unlock all 6 ID photo sizes and unlimited ecommerce batch ZIP export.'}
            </p>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close">
            <X size={15} />
          </button>
        </div>

        {licenseStatus.active ? (
          <div className="banner banner-ok">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                <CheckCircle2 size={16} />
                <span>{isZh ? '离线签名验证成功，Pro 功能已全部解锁' : 'Pro License Active'}</span>
              </div>
              {licenseStatus.payload && (
                <div style={{ fontSize: 12, marginTop: 4 }}>
                  {licenseStatus.payload.buyer} ({licenseStatus.payload.id})
                </div>
              )}
            </div>
            {!licenseStatus.preset && (
              <button type="button" className="btn btn-sm" onClick={handleDeactivate}>
                {isZh ? '移除授权' : 'Remove'}
              </button>
            )}
          </div>
        ) : (
          <form onSubmit={handleActivate} className="stack">
            <div>
              <label htmlFor="ppack-key-input" className="field-label">
                {isZh ? '输入激活码（格式 PPACK-...）' : 'License Key (PPACK-...)'}
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="ppack-key-input"
                  type="text"
                  className="input"
                  style={{ fontFamily: 'Consolas, monospace' }}
                  placeholder="PPACK-..."
                  value={inputKey}
                  onChange={(e) => setInputKey(e.target.value)}
                />
                <button type="submit" className="btn btn-primary" style={{ whiteSpace: 'nowrap' }}>
                  <KeyRound size={15} />
                  <span>{isZh ? '离线激活' : 'Activate'}</span>
                </button>
              </div>
            </div>
            {errorMsg && <div className="banner banner-err">{errorMsg}</div>}
          </form>
        )}
      </div>
    </div>
  );
}
