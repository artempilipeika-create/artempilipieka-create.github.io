// Finished panel sizes. Never apply the cut grid to coordinates, hardware or tape.
export const halfMm=value=>Math.round(value*2)/2;
export const onHalfMm=value=>Number.isFinite(value)&&Number.isInteger(2*value);

// Round the boundaries, not each panel separately. The cumulative error is at
// most a quarter of a millimetre. The final boundary is exactly the total.
export function divideParts(total,count){
  if(!Number.isInteger(count)||count<1||!onHalfMm(total))
    throw Error('Для деления укажите размер с шагом 0,5 мм.');
  const units=total*2;
  let previous=0;
  return Array.from({length:count},(_,i)=>{
    const end=Math.round(units*(i+1)/count);
    const length=(end-previous)/2;
    previous=end;
    return length;
  });
}

// Wait for commit so typing a decimal never moves the caret. Empty optional
// fields stay automatic and invalid limits are still handled by the form.
export function snapPartField(input){
  const n=input.valueAsNumber;
  if(!Number.isFinite(n)||input.validity.rangeUnderflow||input.validity.rangeOverflow||onHalfMm(n))return false;
  input.value=String(halfMm(n));
  return true;
}
