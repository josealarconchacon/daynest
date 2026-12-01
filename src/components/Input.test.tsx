import { render, screen } from '@testing-library/react';
import { Input } from './Input';

describe('Input', () => {
  it('links the error message with aria-describedby', () => {
    render(<Input label="Title" error="Add a title" />);
    const input = screen.getByLabelText('Title');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Add a title');
  });
});
