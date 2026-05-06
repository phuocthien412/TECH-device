import { useState, useEffect } from 'react';
import type { Breakpoints } from '../types/common';

const useBreakpoints = (): Breakpoints => {
    const [state, setState] = useState<Breakpoints>({ sm: false, md: false });

    useEffect(() => {
        const smQuery = window.matchMedia('(min-width: 576px)');
        const mdQuery = window.matchMedia('(min-width: 768px)');

        const update = () => setState({ sm: smQuery.matches, md: mdQuery.matches });

        update();
        smQuery.addEventListener?.('change', update);
        mdQuery.addEventListener?.('change', update);

        return () => {
            smQuery.removeEventListener?.('change', update);
            mdQuery.removeEventListener?.('change', update);
        };
    }, []);

    return state;
};

export default useBreakpoints;
