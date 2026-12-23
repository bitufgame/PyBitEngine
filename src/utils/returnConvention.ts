import type { PbeFunction } from '../types/catalog';

export type ReturnConventionId =
  | 'void'
  | 'dx12_bool_1_ok'
  | 'pbe_ok_0'
  | 'batch_count'
  | 'win32_error_0'
  | 'bool_predicate'
  | 'c_bool_1_0'
  | 'event_id'
  | 'handle'
  | 'hresult'
  | 'buffer_or_value';

export interface ReturnConventionSummary {
  id: ReturnConventionId;
  label: string;
  checkSnippet: string;
  accentClass: string;
}

/**
 * Derives the exact C/Python return-value check convention for any PyBitEngine function
 * so developers never invert `0 == PBE_OK` vs `1 == DX12 success` vs Win32 `ERROR_SUCCESS`.
 */
export function getReturnConvention(fn: Pick<PbeFunction, 'name' | 'module' | 'tier' | 'returnType' | 'returnDescription' | 'errorCodes'>): ReturnConventionSummary {
  const rt = fn.returnType.trim();
  const rd = fn.returnDescription;
  const errs = fn.errorCodes.join(' ');

  if (rt === 'None' || rt === 'None (void)' || rt === 'void') {
    return {
      id: 'void',
      label: 'Nessun ritorno (void)',
      checkSnippet: 'Nessun valore da controllare',
      accentClass: 'text-slate-600 dark:text-slate-400',
    };
  }

  if (fn.name === 'FDx12LastError' || fn.name === 'Dx12LastError') {
    return {
      id: 'hresult',
      label: 'Win32 / DXGI HRESULT',
      checkSnippet: 'if hr == 0:  # S_OK',
      accentClass: 'text-amber-700 dark:text-amber-300',
    };
  }

  if (rt === 'HWND' || rt === 'DX12' || rt === 'c_void_p') {
    return {
      id: 'handle',
      label: 'Handle nativo',
      checkSnippet: 'if handle:  # non nullo',
      accentClass: 'text-sky-700 dark:text-sky-300',
    };
  }

  if (rt === 'bool') {
    return {
      id: 'bool_predicate',
      label: 'Booleano Python',
      checkSnippet: 'if ok:  # True / False',
      accentClass: 'text-emerald-700 dark:text-emerald-300',
    };
  }

  if (
    rt !== 'int | None' &&
    (rd.includes('ERROR_SUCCESS') || errs.includes('ERROR_SUCCESS'))
  ) {
    return {
      id: 'win32_error_0',
      label: 'Win32 (0 = OK, >0 = errore)',
      checkSnippet: 'if err == 0:  # ERROR_SUCCESS',
      accentClass: 'text-amber-700 dark:text-amber-300',
    };
  }

  if (
    rd.includes('convenzione booleana Win32/DX12') ||
    rd.includes('1 se i puntatori di uscita') ||
    rd.includes("1 se l'operazione DirectX 12") ||
    rd.includes('1 se i limiti della camera') ||
    errs.includes('1 = successo')
  ) {
    return {
      id: 'dx12_bool_1_ok',
      label: 'DX12 (1 = OK, 0 = errore)',
      checkSnippet: 'if ok == 1:  # successo DX12',
      accentClass: 'text-amber-700 dark:text-amber-300',
    };
  }

  if (
    rd.includes('convenzione booleana C') ||
    rd.includes('Predicato C:') ||
    (fn.tier === 'MAX' &&
      (fn.name.endsWith('Exists') ||
        fn.name.endsWith('HitTest') ||
        fn.name.endsWith('Intersects') ||
        fn.name.endsWith('IsPlaying') ||
        fn.name.endsWith('IsPaused') ||
        fn.name.endsWith('IsActive') ||
        fn.name.endsWith('IsNone') ||
        fn.name.endsWith('IsHovered') ||
        fn.name.endsWith('IsLost') ||
        fn.name.endsWith('IsDeviceLost') ||
        fn.name === 'Dx12Alive' ||
        fn.name === 'Dx12PollEvents'))
  ) {
    return {
      id: 'c_bool_1_0',
      label: 'Predicato C (1 = vero, 0 = falso)',
      checkSnippet: 'if flag == 1:  # vero',
      accentClass: 'text-emerald-700 dark:text-emerald-300',
    };
  }

  if (rd.includes('ID uint64 > 0') || rd.includes('ID `uint64 > 0`')) {
    return {
      id: 'event_id',
      label: 'ID evento (>0 = OK, 0 = errore)',
      checkSnippet: 'if ev_id > 0:  # registrato',
      accentClass: 'text-sky-700 dark:text-sky-300',
    };
  }

  if (rd.includes('Numero di elementi applicati (>= 0)')) {
    return {
      id: 'batch_count',
      label: 'Conteggio (>=0 = OK, <0 = PBE_ERR)',
      checkSnippet: 'if count >= 0:  # applicati',
      accentClass: 'text-emerald-700 dark:text-emerald-300',
    };
  }

  if (
    rd.includes('0 (PBE_OK)') ||
    rd.includes('0 (PBE_EV_OK)') ||
    rd.includes('`0` (`PBE_OK`)') ||
    rd.includes('`0` (`PBE_EV_OK`)')
  ) {
    return {
      id: 'pbe_ok_0',
      label: 'PBE (0 = OK, <0 = PBE_ERR)',
      checkSnippet: 'if rc == 0:  # PBE_OK',
      accentClass: 'text-emerald-700 dark:text-emerald-300',
    };
  }

  return {
    id: 'buffer_or_value',
    label: 'Valore / dato calcolato',
    checkSnippet: `Ritorno diretto (${rt})`,
    accentClass: 'text-violet-700 dark:text-violet-300',
  };
}
