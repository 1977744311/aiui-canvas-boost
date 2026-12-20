"""Off-device checks for the numeric export and frame selection logic."""
from pathlib import Path
import sys
import unittest
import json
import struct

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'benchmarks'))
from frame_timeline import fields, window, decode, PENDING
from poses import expected, digest
from capture import measurements, SCENES, parse
from versions import capture as versions
from layer_times import parse_latency, layer_window, select_layer, parse_swaps


def var(n):
    b = bytearray()
    while n > 127:
        b.append(n & 127 | 128)
        n >>= 7
    b.append(n)
    return b


def message(*items):
    out = bytearray()
    for key, value in items:
        if type(value) is int:
            out += var(8 * key) + var(value)
        else:
            out += var(8 * key + 2) + var(len(value)) + value
    return bytes(out)


def packet(ts, kind, *values, clock=3):
    return message((1, message((8, ts), (58, clock), (76, message((kind, message(*values)))))))


def fake_run(order='ABBA'):
    events = [(0, 'BEGIN', order)]
    entries, refs, ends = [], {}, {}
    scenarios = SCENES if order == 'ABBA' else SCENES[::-1]
    for i in range(16):
        start = (i * 13 + 3) * 10**9
        mode = 'direct' if order[i % 4] == 'A' else 'buffered'
        events.append((start, 'START', f'{i} {scenarios[i//4]} {mode}'))
        events.append((start + 12 * 10**9, 'END', f'{i} 120'))
        events.append((start + 12 * 10**9, 'US', json.dumps([i, 0, [j * 100_000 for j in range(1, 121)]])))
        for t in range(120):
            token = 120 * i + t
            ts = start + t * 100_000_000
            entries.append((ts, token, 1))
            refs[token] = (ts + 1, token, 1)
            ends[token] = ts + 2
    return events + [(211_000_000_000, 'DONE', order)], (entries, refs, ends)


class VersionCapture(unittest.TestCase):
    def test_pid_and_fractional_marker_clock(self):
        line = ' 427.012345  42 10 I Ink : BV_BEGIN ABBA'
        self.assertEqual(versions.parse(line, 42), (427012345000, 'BEGIN', 'ABBA'))
        self.assertIsNone(versions.parse(line, 43))
        self.assertIsNone(versions.parse('other output', 42))

    def test_recover_only_matching_complete_retained_run(self):
        full = [(0, 'BEGIN', 'ABBA')]
        full.extend((i*10**9, 'START' if i%2 else 'END', str(i)) for i in range(1, 49))
        full.append((49*10**9, 'DONE', 'ABBA'))
        partial = full[:46] + full[47:]
        self.assertEqual(versions.reconcile(partial, full), full)
        self.assertEqual(versions.reconcile(full, []), full)
        for replay in [partial, full + full, full[1:], full[:-1],
                       full[:5]+[(5011000000, 'START', '5')]+full[6:],
                       full[:5]+[(5000000000, 'START', 'other')]+full[6:]]:
            with self.assertRaises(ValueError):
                versions.reconcile(partial, replay)
        for stream in [[], partial[1:], partial[:-1], full[:4]+full[3:]]:
            with self.assertRaises(ValueError):
                versions.reconcile(stream, full)

    def test_reject_incomplete_or_reordered_stream(self):
        for bad in [[], [(1, 'BEGIN', 'ABBA'), (2, 'DONE', 'ABBA')],
                    [(2, 'BEGIN', 'BAAB'), (1, 'DONE', 'BAAB')]]:
            with self.assertRaises(ValueError):
                versions.measurements(bad, None)


class Timeline(unittest.TestCase):
    def test_skip_other_pid_and_dropped_buffer_and_count_display_once(self):
        data = bytearray()
        for i in range(9):
            t = (i + 1) * 50_000_000
            data += packet(t, 4, (1, 20+i), (2, 40+i), (3, max(i, 1)),
                           (4, 999 if i == 4 else 42), (5, b'layer'),
                           (6, 4 if i == 6 else 1), (11, 1))
            data += packet(t+1, 2, (1, 60+i), (2, i), (4, 1))
            data += packet(t+2, 5, (1, 60+i))
        result = window(decode(bytes(data), 42), 0, 500_000_000)
        self.assertEqual(result, [50_000_000, 50_000_000, 100_000_000, 100_000_000, 50_000_000])

    def test_boottime_alignment_and_clock_changes(self):
        def snapshot(offset):
            a = message((1, 3), (2, 1200), (4, 1000))
            b = message((1, 6), (2, 1200000+offset))
            return message((1, message((6, message((1, a), (1, b))))))
        offset = 2468000000000
        raw = bytearray()
        for i in range(8):
            ts = (i+1) * 33333333 + offset
            raw += packet(ts, 4, (1, 100+i), (2, 200+i), (3, i), (4, 42), (11, 1), clock=6)
            raw += packet(ts+1, 2, (1, 300+i), (2, i), (4, 1), clock=6)
            raw += packet(ts+2, 5, (1, 300+i), clock=6)
        good = snapshot(offset) + bytes(raw)
        result = window(decode(good, 42), 0, 500000000)
        self.assertEqual(result, [33333333] * 7)
        for bad in [bytes(raw), good+snapshot(offset+5000000), good+packet(1, 5, (1, 444))]:
            with self.assertRaises(ValueError):
                decode(bad, 42)

    def test_layer_filters(self):
        self.assertEqual(select_layer('mCurrentFocus=Window{ab7 u0 demo.app}',
                                      'ab7 demo.app#123\naba demo.app#789', 'demo.app'), 'ab7 demo.app#123')
        with self.assertRaises(ValueError):
            select_layer('mCurrentFocus=Window{ab7 u0 demo.app}', 'foo', 'demo.app')
        records = '16666666\n1 10 20\n2 -1 30\n3 0 50\n1 10 20\n4 9223372036854775807 23'
        self.assertEqual(parse_latency(records), {10})
        self.assertEqual(layer_window([1,10,20,40,100],10,100), [10,20])
        with self.assertRaises(ValueError):
            layer_window([10,20],0,1000)

    def test_swap_source_selects_recent_non_ime_window(self):
        report = """Window: previous
Flags,IntendedVsync,SwapBuffers,Other
0,123,456,789
Window: InputMethod
Flags,IntendedVsync,SwapBuffers,Other
0,1111,2000,2222
Window: active
Flags,IntendedVsync,SwapBuffers,Other
0,123,9223372036854775807,789
0,123,565,789
0,133,677,889
0,133,677,889
"""
        self.assertEqual(parse_swaps(report), {565, 677})
        events, (_, _, ends) = fake_run()
        rows = measurements(events, sorted(ends.values()), 'swap')
        self.assertTrue(all(r['source'] == 'swap' for r in rows))

    def test_invalid_traces_fail(self):
        for broken in [b'\x80', b'\x00', b'\x0a\x0b\xff']:
            with self.assertRaises(ValueError):
                list(fields(broken))
        _, trace = fake_run()
        trace[2][1] = PENDING
        with self.assertRaises(ValueError):
            window(trace, 0, 5_000_000_000)

    def test_parse_only_markers(self):
        self.assertEqual(parse(' 427.053  42 10 I Ink : CB_END 0 110\n'), (427053000000, 'END', '0 110'))
        self.assertIsNone(parse('other output'))

    def test_pose_gate(self):
        self.assertEqual(expected(0), '0 lines96 direct 0')
        self.assertEqual(expected(53), '53 mesh6144 buffered 1')
        self.assertEqual(expected(63), '63 mesh6144 buffered 10.5')
        self.assertEqual(len(set(expected(i) for i in range(64))), 64)
        image = (Path(__file__).resolve().parents[1] / 'docs/lines96.png').read_bytes()
        self.assertEqual(len(digest(image)), 64)
        for bad in (b'', image[:-15], image[:16]+struct.pack('>II',100,100)+image[24:]):
            with self.assertRaises(ValueError):
                digest(bad)

    def test_order_clocks_and_schema(self):
        for order in ('ABBA', 'BAAB'):
            rows = measurements(*fake_run(order))
            self.assertEqual(len(rows), 16)
            self.assertEqual(rows[0]['gapsNs'], [100_000_000] * 79)
            self.assertEqual(rows[0]['appGapsUs'], [100_000] * 79)
            self.assertEqual(rows[0]['appNs'], 7900000000)
            self.assertEqual(set(rows[0]), {'source','scene','mode','run','appNs','appFrames','appGapsUs','gapsNs'})

    def test_missing_whole_timestamp_batch_is_not_a_clock_failure(self):
        events, trace = fake_run()
        events.pop(3)
        with self.assertRaisesRegex(ValueError, 'Missing app samples'):
            measurements(events, trace)

    def test_truncated_batches_or_path_change_invalidate_run(self):
        for index, bad in [(1, '0 lines96 buffered'), (3, '[0,1,[2,3,4]]')]:
            events, trace = fake_run()
            events[index] = (*events[index][:2], bad)
            with self.assertRaises(ValueError):
                measurements(events, trace)


if __name__ == '__main__':
    unittest.main()
