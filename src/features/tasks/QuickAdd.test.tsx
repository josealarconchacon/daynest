import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { QuickAdd } from './QuickAdd';

function setup() {
  const onAdd = vi.fn();
  render(<QuickAdd onAdd={onAdd} />);
  return {
    onAdd,
    input: screen.getByRole('textbox', { name: 'Add a task' }),
    user: userEvent.setup(),
  };
}

describe('QuickAdd', () => {
  it('Enter adds the trimmed title, then clears and keeps focus', async () => {
    const { onAdd, input, user } = setup();
    await user.type(input, '  Buy milk {Enter}');
    expect(onAdd).toHaveBeenCalledWith('Buy milk');
    expect(input).toHaveValue('');
    expect(input).toHaveFocus();
  });

  it('adds several in a row', async () => {
    const { onAdd, input, user } = setup();
    await user.type(input, 'One{Enter}Two{Enter}');
    expect(onAdd.mock.calls).toEqual([['One'], ['Two']]);
  });

  it('a blank Enter does nothing', async () => {
    const { onAdd, input, user } = setup();
    await user.type(input, '   {Enter}');
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('stops at 200 characters', async () => {
    const { input, user } = setup();
    await user.click(input);
    await user.paste('a'.repeat(250));
    expect(input).toHaveValue('a'.repeat(200));
  });
});
