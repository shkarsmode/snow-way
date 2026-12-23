import type { DeathCause } from '../sim/world';

const BY_CAUSE: Readonly<Record<DeathCause, readonly string[]>> = {
    spike: ['POINTY END FIRST.', 'THOSE WERE SHARP.', 'SPIKES 1, YOU 0.', 'IT WAS RIGHT THERE.', 'YOU SAW THAT. RIGHT?', 'OUCH.'],
    crush: ['FLATTENED.', 'LOOK UP. SOMETIMES.', 'PANCAKE.', 'THE SKY FELL. ON YOU.', 'SQUISH.'],
    fall: ['THE FLOOR LIED.', 'GRAVITY STILL WORKS.', 'WHERE DID THE FLOOR GO?', 'TRUST NO SNOW.', 'BYE.'],
    ball: ['KARMA ROLLS.', 'TOO SLOW.', 'SNOWBALLED.', 'IT WAS BEHIND YOU.'],
    snow: ['BURIED.', 'THE AVALANCHE WINS.', 'COLD. VERY COLD.', 'UP. GO UP.'],
    bite: ['THAT WAS NOT A SNOWMAN.', 'CHOMP.', 'IT HAD TEETH.', 'NEVER HUG STRANGERS.'],
    saw: ['SLICED.', 'IT GOES ROUND. YOU GO DOWN.', 'TIMING IS A SKILL.', 'THAT WAS A SAW.', 'CLEAN CUT.'],
    shot: ['RETURN TO SENDER.', 'IT EVEN GLOWED FIRST.', 'BULLSEYE.', 'DUCK. OH WAIT, YOU CAN\'T.', 'POSTAGE DUE.'],
    echo: ['YOU KILLED YOU.', 'STOP FOLLOWING ME.', 'BE QUICKER THAN YOURSELF.', 'HAUNTED BY YOUR CHOICES.'],
    twin: ['THE OTHER YOU. REMEMBER?', 'YOUR REFLECTION DID NOT LIKE THAT.', 'WATCH BOTH OF YOU.', 'IT DIED. SO DID YOU.'],
};

const ANY = ['AGAIN?', 'SO CLOSE. NOT REALLY.', 'SNOW WAY.', 'BOLD STRATEGY.', 'WE BOTH KNEW.', 'THE SNOWMAN IS LAUGHING.', 'TRY JUMPING.', 'ONE MORE. JUST ONE.', 'SKILL ISSUE.'];

const MILESTONES: Readonly<Record<number, string>> = {
    5: 'FIVE. WARMING UP?',
    10: 'TEN. IMPRESSIVE.',
    25: '25. THE SNOWMAN FEELS BAD.',
    50: '50. MAYBE A BREAK?',
    75: '75. STILL HERE?',
    100: '100. LEGEND.',
    150: '150. THE LEVEL IS GETTING TIRED.',
    200: '200. SEND HELP.',
};

let last = '';

/** Something rude to say about this death, never the same line twice in a row. */
export function taunt(cause: DeathCause, deathsHere: number, firstEver: boolean): string {
    if (firstEver) return "THAT'S HOW IT GOES HERE.";

    const milestone = MILESTONES[deathsHere];

    if (milestone) return (last = milestone);

    const pool = Math.random() < 0.7 ? BY_CAUSE[cause] : ANY;
    let line = pool[Math.floor(Math.random() * pool.length)];

    for (let i = 0; i < 4 && line === last; i++) line = pool[Math.floor(Math.random() * pool.length)];
    last = line;

    return line;
}
