import sys
import unittest
import xml.dom.minidom
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "game"))
import rover


class RoverTest(unittest.TestCase):
    def setUp(self):
        self.state = {**rover.new_sector(1), "total": 0, "log": []}

    def test_sectors_are_solvable_and_repeatable(self):
        for n in range(1, 60):
            s = rover.new_sector(n)
            self.assertEqual(s, rover.new_sector(n))
            self.assertEqual(rover.route(set(s["rocks"]), s["rover"], s["goal"]), s["best"])

    def test_bad_input_changes_nothing(self):
        for title, login in [("rover|up; rm -rf /", "a"), ("rover|$(id)", "a"), ("hello", "a"), ("rover|up", "<img>"), ("rover|left", "a")]:
            self.assertIs(rover.apply(self.state, title, login)[0], self.state)

    def test_shortest_route_wins_and_opens_next_sector(self):
        s = self.state
        for _ in range(s["best"]):
            rocks, goal = {tuple(r) for r in s["rocks"]}, tuple(s["goal"])
            here = rover.route(rocks, tuple(s["rover"]), goal)
            for word, (dx, dy) in rover.MOVES.items():
                p = (s["rover"][0] + dx, s["rover"][1] + dy)
                if 0 <= p[0] < rover.COLS and 0 <= p[1] < rover.ROWS and p not in rocks and rover.route(rocks, p, goal) == here - 1:
                    s, reply = rover.apply(s, f"rover|{word}", "someone")
                    break
        self.assertIn("reached the star", reply)
        self.assertEqual((s["sector"], s["used"], len(s["log"])), (2, 0, 5))

    def test_board_is_valid_svg(self):
        xml.dom.minidom.parseString(rover.board(self.state))


unittest.main()
