export interface StockAdjustmentValidationResult {
  valid: boolean;
  error?: string;
  physicalDelta: number;
  newAvailableStock: number;
}

export function validateStockAdjustment(input: {
  currentPhysical: number;
  paidUnpicked: number;
  newPhysicalStock: number;
  reason: string;
}): StockAdjustmentValidationResult {
  if (!input.reason.trim()) {
    return {
      valid: false,
      error: 'Alasan koreksi stok wajib diisi.',
      physicalDelta: 0,
      newAvailableStock: input.currentPhysical - input.paidUnpicked,
    };
  }

  if (!Number.isInteger(input.newPhysicalStock) || input.newPhysicalStock < 0) {
    return {
      valid: false,
      error: 'Stok fisik harus berupa bilangan bulat 0 atau lebih.',
      physicalDelta: 0,
      newAvailableStock: input.currentPhysical - input.paidUnpicked,
    };
  }

  if (input.newPhysicalStock < input.paidUnpicked) {
    return {
      valid: false,
      error: `Stok fisik tidak boleh kurang dari jumlah lunas belum diambil (${input.paidUnpicked}).`,
      physicalDelta: 0,
      newAvailableStock: input.currentPhysical - input.paidUnpicked,
    };
  }

  return {
    valid: true,
    physicalDelta: input.newPhysicalStock - input.currentPhysical,
    newAvailableStock: input.newPhysicalStock - input.paidUnpicked,
  };
}
