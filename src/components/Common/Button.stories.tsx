import { Button } from './Button';

export default {
  title: 'Common/Button',
  component: Button,
  args: {
    children: 'Button',
  },
  argTypes: {
    variant: {
      control: { type: 'select' },
      options: ['primary', 'secondary', 'ghost', 'danger'],
    },
  },
};

export const Primary = {
  args: {
    variant: 'primary',
  },
};

export const Secondary = {
  args: {
    variant: 'secondary',
  },
};

export const Ghost = {
  args: {
    variant: 'ghost',
  },
};

export const Danger = {
  args: {
    variant: 'danger',
  },
};

export const Disabled = {
  args: {
    variant: 'primary',
    disabled: true,
  },
};
