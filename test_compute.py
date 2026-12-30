"""Small hand-checkable fixtures for the ratio estimator and household roster."""

import unittest

import numpy as np
import pandas as pd

from compute import outcomes, summarize, tier


class EstimatorTest(unittest.TestCase):
    def test_grades_and_age(self):
        homes = pd.DataFrame(dict(SERIALNO=["A", "B"], NP=[4, 2]))
        people = pd.DataFrame(
            dict(
                SERIALNO=list("AAAABBG"),
                AGEP=[4, 5, 17, 42, 18, 13, 11],
                SCH=[2, 2, 3, 1, 2, 2, 2],
                SCHG=[1, 2, 14, None, 14, 9, 5],
            )
        )
        x = outcomes(homes, people)
        np.testing.assert_equal(x[:, 1:4], [[4, 2, 1], [2, 1, 1]])
        np.testing.assert_equal(x[:, 12:], [[1, 0, 1, 1, 0, 0], [0, 1, 0, 0, 1, 0]])

    def test_weighted_cutpoints(self):
        bins, cuts = tier(
            np.array([100, 200, 300, 400, np.nan]),
            np.array([3, 1, 2, 3, 1]),
            np.ones(5, bool),
        )
        self.assertEqual(cuts, [100, 300])
        self.assertEqual(bins.tolist(), [1, 2, 2, 3, 0])

    def test_standard_error_and_suppression(self):
        totals = np.tile([50.0, 110.0], (81, 1))
        totals[0, 1] = 100
        self.assertEqual(summarize(totals, 30), [30, 50, 2.0, 0.4])
        self.assertIsNone(summarize(totals, 29))
        totals[2, 0] = 0
        self.assertIsNone(summarize(totals, 30)[3])


if __name__ == "__main__":
    unittest.main()
