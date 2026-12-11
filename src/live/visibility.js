// Who can watch a live: friends the host invited, or anyone on Bell.
import { Globe, Lock } from 'lucide-react';

export const VIS = {
  friends: { Icon: Lock, label: 'Friends', line: 'Only friends you invite can join. Go public any time.' },
  public: { Icon: Globe, label: 'Public', line: 'Anyone on Bell can find and watch.' },
};
